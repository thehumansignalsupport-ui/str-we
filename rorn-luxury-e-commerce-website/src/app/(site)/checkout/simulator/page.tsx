import { notFound, redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { orderItems, orders } from "@/db/schema";
import { fulfilOrder } from "@/lib/orders";
import { formatPrice } from "@/lib/format";
import { safeEqual } from "@/lib/security";
import { simulatorEnabled } from "@/lib/stripe";

export const metadata = { title: "Payment simulator", robots: { index: false } };

async function load(orderNumber: string, token: string) {
  const [order] = await db.select().from(orders).where(eq(orders.orderNumber, orderNumber)).limit(1);
  if (!order || order.provider !== "simulator" || !safeEqual(order.accessToken, token)) return null;
  return order;
}

async function settle(fd: FormData) {
  "use server";
  if (!simulatorEnabled()) notFound();
  const order = await load(String(fd.get("order")), String(fd.get("t")));
  if (!order) notFound();
  if (fd.get("outcome") === "fail") {
    await db.update(orders).set({ status: "failed", failureReason: "Simulated failure" }).where(eq(orders.id, order.id));
    redirect("/checkout?failed=1");
  }
  await fulfilOrder(order.id);
  redirect(`/order/${order.orderNumber}?t=${order.accessToken}`);
}

export default async function SimulatorPage({ searchParams }: { searchParams: Promise<{ order?: string; t?: string }> }) {
  if (!simulatorEnabled()) notFound();
  const sp = await searchParams;
  const order = await load(sp.order || "", sp.t || "");
  if (!order) notFound();
  const items = await db.select().from(orderItems).where(eq(orderItems.orderId, order.id));
  return (
    <div className="wrap max-w-xl pt-16">
      <p className="border border-[#8a3b2e]/40 bg-[#8a3b2e]/5 p-4 text-xs uppercase tracking-[0.12em] text-[#8a3b2e]">
        Development payment simulator — no real payment is taken. This page does not exist once Stripe keys are configured.
      </p>
      <h1 className="display mt-8 text-5xl">Simulated payment</h1>
      <p className="mt-3 text-muted">Order {order.orderNumber} · {order.email}</p>
      <ul className="mt-6 divide-y divide-line border-y border-line">
        {items.map((i) => <li key={i.id} className="flex justify-between py-3"><span>{i.title}</span><span>{formatPrice(i.priceCents, order.currency)}</span></li>)}
        <li className="flex justify-between py-3 font-medium"><span>Total</span><span>{formatPrice(order.totalCents, order.currency)}</span></li>
      </ul>
      <form action={settle} className="mt-8 flex flex-wrap gap-3">
        <input type="hidden" name="order" value={order.orderNumber} />
        <input type="hidden" name="t" value={order.accessToken} />
        <button name="outcome" value="pay" className="btn btn-primary">Simulate successful payment</button>
        <button name="outcome" value="fail" className="btn btn-secondary">Simulate failed payment</button>
      </form>
    </div>
  );
}
