import { eq } from "drizzle-orm";
import { db } from "@/db";
import { orders } from "@/db/schema";
import { isEmail, siteUrl } from "@/lib/format";
import { createPendingOrder, emailOwnsProducts, quoteCart } from "@/lib/orders";
import { ipFromRequest, rateLimit } from "@/lib/security";
import { createCheckoutSession, createCoupon, simulatorEnabled, stripeConfigured } from "@/lib/stripe";

export async function POST(req: Request) {
  if (!rateLimit(`checkout:${ipFromRequest(req)}`, 12, 10 * 60_000)) {
    return Response.json({ error: "Too many attempts. Please wait a few minutes and try again." }, { status: 429 });
  }
  const body = (await req.json().catch(() => null)) as { email?: string; productIds?: number[]; code?: string } | null;
  const email = String(body?.email || "").trim().toLowerCase();
  if (!isEmail(email)) return Response.json({ error: "Please enter a valid email address — your purchase is delivered there." }, { status: 400 });
  if (!body || !Array.isArray(body.productIds)) return Response.json({ error: "Your bag is empty." }, { status: 400 });

  const quote = await quoteCart(body.productIds.map(Number), String(body.code || "").slice(0, 40));
  if (!quote.ok) return Response.json({ error: quote.error }, { status: 400 });

  // Prevent accidental duplicate purchases of the same digital product.
  const owned = await emailOwnsProducts(email, quote.items.map((i) => i.id));
  if (owned.length) {
    return Response.json(
      { error: `You have already purchased “${owned[0].title}” with this email. Use “My purchases” to download it again.`, owned: owned.map((o) => o.productId) },
      { status: 409 },
    );
  }

  if (!stripeConfigured() && !simulatorEnabled()) {
    return Response.json({ error: "Online payments are not available yet. Please check back soon." }, { status: 503 });
  }

  const provider = stripeConfigured() ? "stripe" : "simulator";
  const order = await createPendingOrder(email, quote, provider);

  if (provider === "simulator") {
    return Response.json({ url: `/checkout/simulator?order=${order.orderNumber}&t=${order.accessToken}` });
  }

  try {
    const cur = quote.currency.toLowerCase();
    const autoTax = process.env.STRIPE_AUTOMATIC_TAX === "true";
    let coupon: string | undefined;
    if (quote.discountCents > 0) {
      coupon = (await createCoupon({ amount_off: quote.discountCents, currency: cur, duration: "once", name: quote.code ?? "Discount", max_redemptions: 1 })).id;
    }
    const session = await createCheckoutSession(
      {
        mode: "payment",
        customer_email: email,
        client_reference_id: order.id,
        metadata: { order_id: order.id, order_number: order.orderNumber },
        payment_intent_data: { receipt_email: email, metadata: { order_id: order.id, order_number: order.orderNumber } },
        line_items: quote.items.map((i) => ({
          quantity: 1,
          price_data: {
            currency: cur,
            unit_amount: i.priceCents,
            ...(autoTax ? { tax_behavior: "exclusive" } : {}),
            product_data: { name: i.title, description: "Digital download" },
          },
        })),
        ...(coupon ? { discounts: [{ coupon }] } : {}),
        ...(autoTax ? { automatic_tax: { enabled: true } } : {}),
        success_url: `${siteUrl()}/order/${order.orderNumber}?t=${order.accessToken}`,
        cancel_url: `${siteUrl()}/checkout?cancelled=1`,
      },
      `order_${order.id}`,
    );
    await db.update(orders).set({ stripeSessionId: session.id }).where(eq(orders.id, order.id));
    if (!session.url) throw new Error("No checkout URL returned");
    return Response.json({ url: session.url });
  } catch (e) {
    console.error("checkout session failed", e);
    await db.update(orders).set({ status: "failed", failureReason: "Could not start checkout" }).where(eq(orders.id, order.id));
    return Response.json({ error: "We couldn't start the secure checkout. Please try again in a moment." }, { status: 502 });
  }
}
