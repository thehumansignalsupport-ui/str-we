import { randomBytes } from "node:crypto";
import { and, eq, inArray, sql } from "drizzle-orm";
import { db } from "@/db";
import { discountCodes, orderItems, orders, products } from "@/db/schema";
import { emailShell, esc, sendEmail } from "@/lib/email";
import { formatPrice, siteUrl } from "@/lib/format";
import { getSettings } from "@/lib/settings";

const ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
export function newOrderNumber() {
  const bytes = randomBytes(8);
  return "RN-" + Array.from(bytes, (b) => ALPHABET[b % ALPHABET.length]).join("");
}

export type Quote = {
  ok: true;
  items: { id: number; slug: string; title: string; priceCents: number }[];
  subtotalCents: number;
  discountCents: number;
  totalCents: number;
  code: string | null;
  codeMessage?: string;
  currency: string;
};

export async function quoteCart(productIds: number[], code?: string | null): Promise<Quote | { ok: false; error: string }> {
  const ids = [...new Set(productIds.filter((n) => Number.isInteger(n)))];
  if (ids.length === 0) return { ok: false, error: "Your bag is empty." };
  if (ids.length > 20) return { ok: false, error: "Too many items in your bag." };
  const rows = await db
    .select()
    .from(products)
    .where(and(inArray(products.id, ids), eq(products.status, "published"), eq(products.isPlaceholder, false)));
  if (rows.length !== ids.length) {
    return { ok: false, error: "One or more items in your bag are no longer available. Please review your bag." };
  }
  if (rows.some((r) => !r.filePath)) return { ok: false, error: "One or more items are not ready for purchase." };
  const settings = await getSettings();
  const subtotal = rows.reduce((s, r) => s + r.priceCents, 0);
  let discount = 0;
  let appliedCode: string | null = null;
  let codeMessage: string | undefined;
  if (code && code.trim()) {
    const [dc] = await db.select().from(discountCodes).where(eq(discountCodes.code, code.trim().toUpperCase())).limit(1);
    if (!dc || !dc.active) codeMessage = "That discount code isn't valid.";
    else if (dc.expiresAt && dc.expiresAt < new Date()) codeMessage = "That discount code has expired.";
    else if (dc.maxUses !== null && dc.usedCount >= dc.maxUses) codeMessage = "That discount code has reached its usage limit.";
    else {
      discount = dc.type === "percent" ? Math.floor((subtotal * dc.value) / 100) : Math.min(dc.value, subtotal);
      appliedCode = dc.code;
      if (subtotal - discount < 100 && subtotal - discount > 0) {
        // Stripe minimum charge safety; keep it simple and honest.
        discount = Math.max(0, subtotal - 100);
      }
    }
  }
  return {
    ok: true,
    items: rows.map((r) => ({ id: r.id, slug: r.slug, title: r.title, priceCents: r.priceCents })),
    subtotalCents: subtotal,
    discountCents: discount,
    totalCents: subtotal - discount,
    code: appliedCode,
    codeMessage,
    currency: settings.currency,
  };
}

export async function emailOwnsProducts(email: string, productIds: number[]) {
  const rows = await db
    .select({ title: orderItems.title, productId: orderItems.productId })
    .from(orderItems)
    .innerJoin(orders, eq(orders.id, orderItems.orderId))
    .where(and(eq(orders.email, email), eq(orders.status, "paid"), inArray(orderItems.productId, productIds)));
  return rows;
}

export async function createPendingOrder(email: string, quote: Quote, provider: "stripe" | "simulator") {
  const [order] = await db
    .insert(orders)
    .values({
      orderNumber: newOrderNumber(),
      email: email.toLowerCase(),
      provider,
      currency: quote.currency,
      subtotalCents: quote.subtotalCents,
      discountCents: quote.discountCents,
      totalCents: quote.totalCents,
      discountCode: quote.code,
      accessToken: randomBytes(24).toString("hex"),
    })
    .returning();
  await db.insert(orderItems).values(
    quote.items.map((i) => ({ orderId: order.id, productId: i.id, title: i.title, priceCents: i.priceCents })),
  );
  return order;
}

/**
 * Idempotent fulfilment. Called ONLY after the payment provider has been verified
 * server-side (signed webhook, or a server-side session retrieval).
 * The conditional UPDATE guarantees that duplicate notifications never fulfil twice.
 */
export async function fulfilOrder(
  orderId: string,
  details: { paymentIntentId?: string | null; taxCents?: number; totalCents?: number } = {},
): Promise<boolean> {
  const updated = await db
    .update(orders)
    .set({
      status: "paid",
      paidAt: new Date(),
      stripePaymentIntentId: details.paymentIntentId ?? undefined,
      taxCents: details.taxCents ?? undefined,
      totalCents: details.totalCents ?? undefined,
      failureReason: null,
    })
    .where(and(eq(orders.id, orderId), inArray(orders.status, ["pending", "failed", "expired"])))
    .returning();
  const order = updated[0];
  if (!order) return false;
  if (order.discountCode) {
    await db
      .update(discountCodes)
      .set({ usedCount: sql`${discountCodes.usedCount} + 1` })
      .where(eq(discountCodes.code, order.discountCode));
  }
  await sendOrderEmail(order.id).catch((e) => console.error("order email failed", e));
  return true;
}

export function orderUrl(orderNumber: string, token: string) {
  return `${siteUrl()}/order/${orderNumber}?t=${token}`;
}

export async function sendOrderEmail(orderId: string) {
  const [order] = await db.select().from(orders).where(eq(orders.id, orderId)).limit(1);
  if (!order) return { sent: false };
  const items = await db.select().from(orderItems).where(eq(orderItems.orderId, orderId));
  const settings = await getSettings();
  const url = orderUrl(order.orderNumber, order.accessToken);
  const lines = items.map((i) => `${i.title} — ${formatPrice(i.priceCents, order.currency)}`);
  const text = [
    `Thank you for your purchase from Rorn.`,
    ``,
    `Order number: ${order.orderNumber}`,
    ...lines,
    order.discountCents ? `Discount: -${formatPrice(order.discountCents, order.currency)}` : "",
    order.taxCents ? `Tax: ${formatPrice(order.taxCents, order.currency)}` : "",
    `Total paid: ${formatPrice(order.totalCents, order.currency)}`,
    ``,
    `Download your purchase and view your receipt:`,
    url,
    ``,
    `You can always get a fresh link from "My purchases" on our website. ${
      settings.contactEmail ? `Questions? Email ${settings.contactEmail} or use` : "Questions? Use"
    } the contact form on our website and include your order number.`,
  ]
    .filter((l) => l !== "")
    .join("\n");
  const html = emailShell(
    `<h1 style="font-weight:400;font-size:24px;margin:0 0 8px">Thank you for your purchase</h1>
     <p style="color:#706C64;margin:0 0 24px">Order ${esc(order.orderNumber)}</p>
     ${items.map((i) => `<p style="margin:0 0 6px">${esc(i.title)} — ${esc(formatPrice(i.priceCents, order.currency))}</p>`).join("")}
     <p style="border-top:1px solid #DDD7CC;padding-top:12px;margin-top:16px"><strong>Total paid: ${esc(formatPrice(order.totalCents, order.currency))}</strong></p>
     <p><a href="${esc(url)}" style="display:inline-block;background:#201F1C;color:#fff;padding:12px 22px;text-decoration:none;font-family:Arial,sans-serif;font-size:14px">Download &amp; view receipt</a></p>
     <p style="color:#706C64;font-size:13px">Need a fresh link later? Use “My purchases” on our website. Questions? Use the contact form and quote your order number.</p>`,
  );
  return sendEmail({ to: order.email, subject: `Your Rorn order ${order.orderNumber}`, text, html });
}
