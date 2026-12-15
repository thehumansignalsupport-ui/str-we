import Link from "next/link";
import { and, desc, eq, ilike, or, type SQL } from "drizzle-orm";
import { db } from "@/db";
import { orders } from "@/db/schema";
import { formatDate, formatPrice } from "@/lib/format";

export const metadata = { title: "Orders" };

const TABS = [["", "All"], ["paid", "Completed"], ["pending", "Pending"], ["failed", "Failed"], ["refunded", "Refunded"], ["expired", "Expired"]];

export default async function AdminOrders({ searchParams }: { searchParams: Promise<{ q?: string; status?: string }> }) {
  const sp = await searchParams;
  const q = (sp.q || "").trim().slice(0, 100);
  const status = sp.status || "";
  const conds: SQL[] = [];
  if (status && TABS.some(([s]) => s === status)) conds.push(eq(orders.status, status as "paid"));
  if (q) conds.push(or(ilike(orders.orderNumber, `%${q}%`), ilike(orders.email, `%${q}%`))!);
  const rows = await db.select().from(orders).where(conds.length ? and(...conds) : undefined).orderBy(desc(orders.createdAt)).limit(200);
  const tone: Record<string, string> = { paid: "bg-[#e3ead8] text-[#3f5130]", pending: "bg-cream text-muted", failed: "bg-[#f0dcd6] text-[#8a3b2e]", refunded: "bg-line text-muted", expired: "bg-line text-muted" };
  return (
    <div className="max-w-5xl">
      <h1 className="serif text-5xl">Orders</h1>
      <form className="mt-8 flex flex-wrap gap-3" role="search">
        <label className="sr-only" htmlFor="oq">Search orders</label>
        <input id="oq" name="q" defaultValue={q} placeholder="Search by order number or email" className="field max-w-sm" />
        {status && <input type="hidden" name="status" value={status} />}
        <button className="btn btn-secondary btn-sm">Search</button>
      </form>
      <nav className="mt-5 flex flex-wrap gap-2 text-sm" aria-label="Order status">
        {TABS.map(([s, l]) => (
          <Link key={s} href={`/admin/orders?${new URLSearchParams({ ...(s ? { status: s } : {}), ...(q ? { q } : {}) })}`} className={`border px-3 py-1.5 ${status === s ? "border-ink bg-ink text-white" : "border-line bg-white"}`}>{l}</Link>
        ))}
      </nav>
      {rows.length === 0 ? (
        <p className="mt-8 border border-line bg-white p-8 text-muted">No orders found.</p>
      ) : (
        <div className="mt-6 overflow-x-auto border border-line bg-white">
          <table className="w-full min-w-[40rem] text-left text-sm">
            <thead className="border-b border-line text-xs uppercase tracking-[0.1em] text-muted"><tr><th className="p-3">Order</th><th className="p-3">Customer</th><th className="p-3">Date</th><th className="p-3">Status</th><th className="p-3 text-right">Total</th></tr></thead>
            <tbody className="divide-y divide-line">
              {rows.map((o) => (
                <tr key={o.id} className="hover:bg-cream/40">
                  <td className="p-3"><Link href={`/admin/orders/${o.id}`} className="underline underline-offset-4">{o.orderNumber}</Link></td>
                  <td className="p-3">{o.email}</td>
                  <td className="p-3 text-muted">{formatDate(o.createdAt)}</td>
                  <td className="p-3"><span className={`px-2 py-0.5 text-xs ${tone[o.status]}`}>{o.status}</span>{o.provider === "simulator" && <span className="ml-2 text-xs text-[#8a3b2e]">simulated</span>}</td>
                  <td className="p-3 text-right">{formatPrice(o.totalCents, o.currency)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
