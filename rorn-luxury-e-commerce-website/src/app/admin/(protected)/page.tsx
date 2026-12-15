import Link from "next/link";
import { count, desc, eq, sql, sum } from "drizzle-orm";
import { db } from "@/db";
import { orderItems, orders, products, contactMessages, reviews } from "@/db/schema";
import { formatDate, formatPrice } from "@/lib/format";
import { getSettings } from "@/lib/settings";
import { simulatorEnabled, stripeMode } from "@/lib/stripe";

export const metadata = { title: "Overview" };

export default async function AdminHome() {
  const settings = await getSettings();
  const cur = settings.currency;
  const [rev] = await db.select({ v: sum(orders.totalCents) }).from(orders).where(eq(orders.status, "paid"));
  const [refunded] = await db.select({ v: sum(orders.totalCents), n: count() }).from(orders).where(eq(orders.status, "refunded"));
  const [paidN] = await db.select({ n: count() }).from(orders).where(eq(orders.status, "paid"));
  const [allN] = await db.select({ n: count() }).from(orders);
  const [pendingN] = await db.select({ n: count() }).from(orders).where(eq(orders.status, "pending"));
  const [failedN] = await db.select({ n: count() }).from(orders).where(eq(orders.status, "failed"));
  const [sold] = await db.select({ n: count() }).from(orderItems).innerJoin(orders, eq(orders.id, orderItems.orderId)).where(eq(orders.status, "paid"));
  const best = await db
    .select({ title: orderItems.title, n: count(), revenue: sum(orderItems.priceCents) })
    .from(orderItems)
    .innerJoin(orders, eq(orders.id, orderItems.orderId))
    .where(eq(orders.status, "paid"))
    .groupBy(orderItems.title)
    .orderBy(desc(count()))
    .limit(5);
  const recent = await db.select().from(orders).where(eq(orders.status, "paid")).orderBy(desc(orders.paidAt)).limit(8);
  const trend = (
    await db.execute(sql`
      select to_char(d, 'DD Mon') as label, coalesce(sum(o.total_cents), 0)::int as cents
      from generate_series(current_date - interval '29 days', current_date, interval '1 day') d
      left join orders o on o.status = 'paid' and o.paid_at::date = d::date
      group by d order by d`)
  ).rows as { label: string; cents: number }[];
  const max = Math.max(1, ...trend.map((t) => t.cents));
  const [newMsgs] = await db.select({ n: count() }).from(contactMessages).where(eq(contactMessages.status, "new"));
  const [draftN] = await db.select({ n: count() }).from(products).where(eq(products.status, "draft"));
  const [revN] = await db.select({ n: count() }).from(reviews);

  const stripe = stripeMode();
  const Stat = ({ label, value, sub }: { label: string; value: string; sub?: string }) => (
    <div className="border border-line bg-white p-5">
      <p className="text-xs uppercase tracking-[0.12em] text-muted">{label}</p>
      <p className="serif mt-2 text-4xl">{value}</p>
      {sub && <p className="mt-1 text-xs text-muted">{sub}</p>}
    </div>
  );

  return (
    <div className="max-w-5xl">
      <h1 className="serif text-5xl">Overview</h1>

      <div className="mt-6 grid gap-3 text-sm md:grid-cols-3">
        <p className="border border-line bg-white p-4"><strong className="font-medium">Payments:</strong> {stripe === "none" ? (simulatorEnabled() ? "development simulator (no real money)" : "not configured") : `Stripe ${stripe} mode`}</p>
        <p className="border border-line bg-white p-4"><strong className="font-medium">Email:</strong> {process.env.RESEND_API_KEY && process.env.EMAIL_FROM ? "Resend configured" : "not configured (emails are not sent)"}</p>
        <p className="border border-line bg-white p-4"><strong className="font-medium">To do:</strong> {newMsgs.n} new message{newMsgs.n === 1 ? "" : "s"} · {draftN.n} draft product{draftN.n === 1 ? "" : "s"}</p>
      </div>

      <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Total revenue" value={formatPrice(Number(rev.v ?? 0), cur)} sub={Number(refunded.n) ? `${formatPrice(Number(refunded.v ?? 0), cur)} refunded (excluded)` : "Paid orders"} />
        <Stat label="Orders" value={String(paidN.n)} sub={`${pendingN.n} pending · ${failedN.n} failed`} />
        <Stat label="Products sold" value={String(sold.n)} />
        <Stat
          label="Checkout completion"
          value={allN.n >= 10 ? `${Math.round((paidN.n / allN.n) * 100)}%` : "—"}
          sub={allN.n >= 10 ? "Paid ÷ started checkouts" : "Shown once there are 10+ started checkouts"}
        />
      </div>
      <p className="mt-2 text-xs text-muted">Visitor-to-order conversion needs a privacy-friendly analytics tool (see README); only checkout completion is measured here.</p>

      <section className="mt-10 border border-line bg-white p-5" aria-labelledby="trend">
        <h2 id="trend" className="serif text-2xl">Sales — last 30 days</h2>
        <div className="mt-6 flex h-40 items-end gap-1" role="img" aria-label="Daily revenue for the last 30 days">
          {trend.map((t) => (
            <div key={t.label} className="group relative flex-1" title={`${t.label}: ${formatPrice(t.cents, cur)}`}>
              <div className="w-full bg-accent/80" style={{ height: `${Math.max(t.cents ? 4 : 1, (t.cents / max) * 100)}%`, opacity: t.cents ? 1 : 0.25 }} />
            </div>
          ))}
        </div>
        <div className="mt-2 flex justify-between text-xs text-muted"><span>{trend[0]?.label}</span><span>{trend[trend.length - 1]?.label}</span></div>
        {Number(rev.v ?? 0) === 0 && <p className="mt-4 text-sm text-muted">No sales yet — the chart fills in as orders arrive.</p>}
      </section>

      <div className="mt-8 grid gap-8 lg:grid-cols-2">
        <section>
          <h2 className="serif text-2xl">Best-performing products</h2>
          {best.length === 0 ? <p className="mt-3 text-sm text-muted">Nothing sold yet.</p> : (
            <ul className="mt-3 divide-y divide-line border-y border-line bg-white text-sm">
              {best.map((b) => <li key={b.title} className="flex justify-between gap-4 px-4 py-3"><span>{b.title}</span><span className="text-muted">{b.n} sold · {formatPrice(Number(b.revenue ?? 0), cur)}</span></li>)}
            </ul>
          )}
        </section>
        <section>
          <h2 className="serif text-2xl">Recent purchases</h2>
          {recent.length === 0 ? <p className="mt-3 text-sm text-muted">No purchases yet.</p> : (
            <ul className="mt-3 divide-y divide-line border-y border-line bg-white text-sm">
              {recent.map((o) => (
                <li key={o.id}><Link href={`/admin/orders/${o.id}`} className="flex justify-between gap-4 px-4 py-3 hover:bg-cream/50"><span>{o.orderNumber} <span className="text-muted">· {o.email}</span></span><span>{formatPrice(o.totalCents, o.currency)}</span></Link></li>
              ))}
            </ul>
          )}
          {recent[0] && <p className="mt-2 text-xs text-muted">Latest: {formatDate(recent[0].paidAt)}</p>}
        </section>
      </div>
      <p className="mt-8 text-xs text-muted">{revN.n} review{revN.n === 1 ? "" : "s"} total.</p>
    </div>
  );
}
