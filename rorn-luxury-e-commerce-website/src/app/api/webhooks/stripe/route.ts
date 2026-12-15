import { eq } from "drizzle-orm";
import { db } from "@/db";
import { orders, webhookEvents } from "@/db/schema";
import { fulfilOrder } from "@/lib/orders";
import { verifyStripeSignature, type StripeSession } from "@/lib/stripe";

export const dynamic = "force-dynamic";

/**
 * Stripe webhook. Security:
 *  1. The raw body must carry a valid Stripe-Signature (HMAC with STRIPE_WEBHOOK_SECRET). Invalid => 400.
 *  2. Each event id is recorded once; replays/duplicates are acknowledged but ignored.
 *  3. Fulfilment itself is idempotent (conditional UPDATE), so duplicates can never create two orders.
 */
export async function POST(req: Request) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret) return new Response("Webhook not configured", { status: 503 });
  const raw = await req.text();
  if (!verifyStripeSignature(raw, req.headers.get("stripe-signature"), secret)) {
    return new Response("Invalid signature", { status: 400 });
  }
  let event: { id: string; type: string; data: { object: StripeSession & { id: string } } };
  try {
    event = JSON.parse(raw);
  } catch {
    return new Response("Bad payload", { status: 400 });
  }

  const inserted = await db.insert(webhookEvents).values({ id: event.id, type: event.type }).onConflictDoNothing().returning();
  if (inserted.length === 0) return Response.json({ received: true, duplicate: true });

  try {
    const s = event.data.object;
    const orderId = s.metadata?.order_id;
    if (event.type === "checkout.session.completed" || event.type === "checkout.session.async_payment_succeeded") {
      if (orderId && s.payment_status === "paid") {
        await fulfilOrder(orderId, {
          paymentIntentId: s.payment_intent,
          taxCents: s.total_details?.amount_tax ?? 0,
          totalCents: s.amount_total ?? undefined,
        });
      }
    } else if (event.type === "checkout.session.async_payment_failed" && orderId) {
      await db.update(orders).set({ status: "failed", failureReason: "Payment failed" }).where(eq(orders.id, orderId));
    } else if (event.type === "checkout.session.expired" && orderId) {
      await db.update(orders).set({ status: "expired" }).where(eq(orders.id, orderId));
    }
  } catch (e) {
    // Let Stripe retry: forget the event so the retry is processed.
    await db.delete(webhookEvents).where(eq(webhookEvents.id, event.id));
    console.error("webhook processing failed", e);
    return new Response("Processing error", { status: 500 });
  }
  return Response.json({ received: true });
}
