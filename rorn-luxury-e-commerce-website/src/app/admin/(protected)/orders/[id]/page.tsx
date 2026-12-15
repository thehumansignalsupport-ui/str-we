import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db } from "@/db";
import { orderItems, orders } from "@/db/schema";
import { formatDate, formatPrice } from "@/lib/format";
import { orderUrl } from "@/lib/orders";
import { refundOrder, resendOrderEmail } from "../../../actions";

export const metadata = { title: "Order" };

const NOTICES: Record<string, string> = {
  resent: "The confirmation email was sent (if email is configured — otherwise it was only written to the server log).",
  refunded: "Order refunded and downloads disabled.",
  norefund: "This order can't be refunded from here (it isn't paid, or no Stripe payment reference is stored). Refund it in the Stripe Dashboard instead.",
  refundfailed: "Stripe refused the refund. Check the Stripe Dashboard for details.",
};

export default async function AdminOrder({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ notice?: string }> }) {
  const { id } = await params;
  const { notice } = await searchParams;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const [o] = await db.select().from(orders).where(eq(orders.id, id));
  if (!o) notFound();
  const [items, history] = await Promise.all([
    db.select().from(orderItems).where(eq(orderItems.orderId, id)),
    db.select().from(orders).where(eq(orders.email, o.email)).orderBy(desc(orders.createdAt)).limit(20),
  ]);
  const m = (c: number) => formatPrice(c, o.currency);
  return (
    <div className="max-w-3xl">
      <Link href="/admin/orders" className="text-sm text-muted hover:text-ink">← All orders</Link>
      <h1 className="serif mt-3 text-5xl">{o.orderNumber}</h1>
      {notice && NOTICES[notice] && <p role="status" className="mt-6 border border-line bg-white p-4 text-sm">{NOTICES[notice]}</p>}
      <dl className="mt-8 grid grid-cols-[9rem_1fr] gap-y-2 text-sm">
        <dt className="text-muted">Status</dt><dd>{o.status}{o.provider === "simulator" ? " (simulated payment)" : ""}</dd>
        <dt className="text-muted">Customer</dt><dd><Link className="underline underline-offset-4" href={`/admin/orders?q=${encodeURIComponent(o.email)}`}>{o.email}</Link></dd>
        <dt className="text-muted">Created</dt><dd>{formatDate(o.createdAt)}</dd>
        <dt className="text-muted">Paid</dt><dd>{formatDate(o.paidAt)}</dd>
        {o.refundedAt && <><dt className="text-muted">Refunded</dt><dd>{formatDate(o.refundedAt)}</dd></>}
        {o.failureReason && <><dt className="text-muted">Failure</dt><dd>{o.failureReason}</dd></>}
        <dt className="text-muted">Stripe payment</dt><dd className="break-all">{o.stripePaymentIntentId ?? "—"}</dd>
      </dl>
      <ul className="mt-8 divide-y divide-line border-y border-line bg-white text-sm">
        {items.map((i) => <li key={i.id} className="flex justify-between px-4 py-3"><span>{i.title} <span className="text-muted">· {i.downloadCount} download{i.downloadCount === 1 ? "" : "s"}</span></span><span>{m(i.priceCents)}</span></li>)}
        {o.discountCents > 0 && <li className="flex justify-between px-4 py-3"><span>Discount {o.discountCode}</span><span>−{m(o.discountCents)}</span></li>}
        {o.taxCents > 0 && <li className="flex justify-between px-4 py-3"><span>Tax</span><span>{m(o.taxCents)}</span></li>}
        <li className="flex justify-between px-4 py-3 font-medium"><span>Total</span><span>{m(o.totalCents)}</span></li>
      </ul>

      {o.status === "paid" && (
        <div className="mt-8 flex flex-wrap gap-3">
          <form action={resendOrderEmail}><input type="hidden" name="id" value={o.id} /><button className="btn btn-secondary btn-sm">Resend download email</button></form>
          <form action={refundOrder}><input type="hidden" name="id" value={o.id} /><button className="btn btn-secondary btn-sm">Refund via {o.provider === "stripe" ? "Stripe" : "simulator"}</button></form>
        </div>
      )}
      {o.status === "paid" && <p className="mt-4 break-all text-xs text-muted">Customer order page: <a className="underline" href={orderUrl(o.orderNumber, o.accessToken)} target="_blank">{orderUrl(o.orderNumber, o.accessToken)}</a><br />Treat this link like a password: anyone with it can download the purchase.</p>}

      <h2 className="serif mt-12 text-3xl">Purchase history for this customer</h2>
      <ul className="mt-3 divide-y divide-line border-y border-line bg-white text-sm">
        {history.map((h) => <li key={h.id}><Link href={`/admin/orders/${h.id}`} className="flex justify-between px-4 py-3 hover:bg-cream/40"><span>{h.orderNumber} · {h.status}</span><span>{formatPrice(h.totalCents, h.currency)}</span></Link></li>)}
      </ul>
    </div>
  );
}
