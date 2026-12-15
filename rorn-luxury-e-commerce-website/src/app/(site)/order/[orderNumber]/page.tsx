import Link from "next/link";
import { eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { orderItems, orders, reviews } from "@/db/schema";
import { Stars } from "@/components/ui";
import { formatDate, formatPrice } from "@/lib/format";
import { fulfilOrder } from "@/lib/orders";
import { safeEqual, signDownloadToken } from "@/lib/security";
import { retrieveCheckoutSession, stripeConfigured } from "@/lib/stripe";
import { getSettings } from "@/lib/settings";
import { AutoRefresh, ClearBag, PrintButton } from "./order-client";
import { ReviewForm } from "./review-form";

export const metadata = { title: "Your order", robots: { index: false, follow: false } };

export default async function OrderPage({
  params,
  searchParams,
}: {
  params: Promise<{ orderNumber: string }>;
  searchParams: Promise<{ t?: string }>;
}) {
  const { orderNumber } = await params;
  const { t = "" } = await searchParams;
  let [order] = await db.select().from(orders).where(eq(orders.orderNumber, orderNumber.toUpperCase())).limit(1);

  if (!order || !safeEqual(order.accessToken, t)) {
    return (
      <div className="wrap max-w-xl py-24 text-center">
        <h1 className="display text-5xl">We couldn&apos;t open that order.</h1>
        <p className="mt-4 text-muted">The link may be incomplete. You can request a fresh link to all of your purchases using the email address you ordered with.</p>
        <Link href="/orders" className="btn btn-primary mt-8">Recover my purchases</Link>
      </div>
    );
  }

  // Never trust the redirect alone: confirm payment with the provider on the server.
  if (order.status === "pending" && order.provider === "stripe" && order.stripeSessionId && stripeConfigured()) {
    try {
      const s = await retrieveCheckoutSession(order.stripeSessionId);
      if (s.payment_status === "paid") {
        await fulfilOrder(order.id, { paymentIntentId: s.payment_intent, taxCents: s.total_details?.amount_tax ?? 0, totalCents: s.amount_total ?? undefined });
        [order] = await db.select().from(orders).where(eq(orders.id, order.id)).limit(1);
      }
    } catch (e) {
      console.error("session verification failed", e);
    }
  }

  const [items, settings] = await Promise.all([db.select().from(orderItems).where(eq(orderItems.orderId, order.id)), getSettings()]);
  const reviewed = items.length ? await db.select({ itemId: reviews.orderItemId, rating: reviews.rating }).from(reviews).where(inArray(reviews.orderItemId, items.map((i) => i.id))) : [];
  const money = (c: number) => formatPrice(c, order.currency);

  return (
    <div className="wrap max-w-3xl pt-12 md:pt-20">
      {order.status === "paid" && <ClearBag />}
      {order.status === "pending" && <AutoRefresh />}

      <p className="eyebrow">Order {order.orderNumber}</p>
      {order.status === "paid" && (
        <>
          <h1 className="display mt-4 text-5xl md:text-7xl">Thank you.</h1>
          <p className="mt-5 text-lg text-muted">Your payment is confirmed and your purchase is ready to download.{" "}
            A confirmation has been sent to <strong className="font-medium text-ink">{order.email}</strong> if email delivery is enabled.</p>
        </>
      )}
      {order.status === "pending" && (
        <>
          <h1 className="display mt-4 text-5xl md:text-6xl">Confirming your payment…</h1>
          <p className="mt-5 text-muted">We haven&apos;t received confirmation from the payment provider yet. This page checks automatically. If you were charged, your download appears here as soon as the payment is confirmed — keep this page&apos;s link.</p>
        </>
      )}
      {(order.status === "failed" || order.status === "expired") && (
        <>
          <h1 className="display mt-4 text-5xl md:text-6xl">Payment not completed</h1>
          <p className="mt-5 text-muted">No payment was received for this order, so you have not been charged by Rorn. Your bag is still saved if you want to try again.</p>
          <Link href="/checkout" className="btn btn-primary mt-8">Return to checkout</Link>
        </>
      )}
      {order.status === "refunded" && (
        <>
          <h1 className="display mt-4 text-5xl md:text-6xl">This order was refunded</h1>
          <p className="mt-5 text-muted">Downloads for a refunded order are no longer available. If you think this is a mistake, please contact us with your order number.</p>
        </>
      )}

      {/* Summary / receipt */}
      <section className="mt-12 border-t border-line pt-8" aria-labelledby="summary">
        <div className="flex items-baseline justify-between">
          <h2 id="summary" className="serif text-3xl">{order.status === "paid" ? "Receipt" : "Order summary"}</h2>
          {order.status === "paid" && <PrintButton />}
        </div>
        <dl className="mt-4 grid grid-cols-[8rem_1fr] gap-y-1 text-sm">
          <dt className="text-muted">Order number</dt><dd>{order.orderNumber}</dd>
          <dt className="text-muted">Date</dt><dd>{formatDate(order.paidAt ?? order.createdAt)}</dd>
          <dt className="text-muted">Email</dt><dd>{order.email}</dd>
          <dt className="text-muted">Payment</dt><dd>{order.provider === "simulator" ? "Development simulator (no real payment)" : "Card / wallet via Stripe"}</dd>
        </dl>
        <ul className="mt-6 divide-y divide-line border-y border-line">
          {items.map((i) => <li key={i.id} className="flex justify-between gap-4 py-3"><span>{i.title}</span><span>{money(i.priceCents)}</span></li>)}
        </ul>
        <dl className="mt-4 space-y-1 text-sm">
          <div className="flex justify-between"><dt className="text-muted">Subtotal</dt><dd>{money(order.subtotalCents)}</dd></div>
          {order.discountCents > 0 && <div className="flex justify-between"><dt className="text-muted">Discount {order.discountCode ? `(${order.discountCode})` : ""}</dt><dd>−{money(order.discountCents)}</dd></div>}
          {order.taxCents > 0 && <div className="flex justify-between"><dt className="text-muted">Tax</dt><dd>{money(order.taxCents)}</dd></div>}
          <div className="flex justify-between border-t border-line pt-2 text-lg"><dt>{order.status === "paid" ? "Total paid" : "Total"}</dt><dd className="font-medium">{money(order.totalCents)}</dd></div>
        </dl>
      </section>

      {order.status === "paid" && (
        <section className="mt-14" aria-labelledby="dl">
          <h2 id="dl" className="serif text-3xl">Your downloads</h2>
          <ul className="mt-5 divide-y divide-line border-y border-line">
            {items.map((i) => {
              const r = reviewed.find((x) => x.itemId === i.id);
              return (
                <li key={i.id} className="py-6">
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <p className="serif text-2xl">{i.title}</p>
                    <a href={`/api/download?token=${signDownloadToken(i.id, 3600)}`} className="btn btn-primary btn-sm">Download</a>
                  </div>
                  {r ? (
                    <p className="mt-3 flex items-center gap-2 text-sm text-muted">Your review: <Stars value={r.rating} /></p>
                  ) : i.productId ? (
                    <ReviewForm order={order.orderNumber} token={order.accessToken} itemId={i.id} title={i.title} />
                  ) : null}
                </li>
              );
            })}
          </ul>
          <ul className="mt-5 space-y-1.5 text-sm text-muted">
            <li>Download links are signed and expire after one hour for your security. Refresh this page any time for a new one.</li>
            <li>If a download is interrupted, simply click Download again — it resumes where it stopped in most browsers.</li>
            <li>Lost this page? Use <Link href="/orders" className="link-quiet">My purchases</Link> with <strong className="font-medium text-ink">{order.email}</strong> to get a fresh link.</li>
          </ul>
        </section>
      )}

      <section className="mt-14 border-t border-line pt-8 text-sm text-muted print:hidden">
        <h2 className="serif text-2xl text-ink">Need help?</h2>
        <p className="mt-2">
          {settings.contactEmail ? <>Email <a className="link-quiet" href={`mailto:${settings.contactEmail}`}>{settings.contactEmail}</a> or </> : null}
          <Link href={`/contact?topic=${order.status === "paid" ? "Download issue" : "Payment issue"}`} className="link-quiet">contact us</Link> and quote order {order.orderNumber}.
        </p>
      </section>
    </div>
  );
}
