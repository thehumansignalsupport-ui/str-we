import { desc } from "drizzle-orm";
import { db } from "@/db";
import { discountCodes } from "@/db/schema";
import { formatDate, formatPrice } from "@/lib/format";
import { getSettings } from "@/lib/settings";
import { discountAction } from "../../actions";
import { DiscountForm } from "./discount-form";

export const metadata = { title: "Discount codes" };

export default async function AdminDiscounts() {
  const [rows, s] = await Promise.all([db.select().from(discountCodes).orderBy(desc(discountCodes.createdAt)), getSettings()]);
  return (
    <div className="max-w-3xl">
      <h1 className="serif text-5xl">Discount codes</h1>
      <p className="mt-3 text-sm text-muted">Customers enter a code in their bag or at checkout. Codes are checked on the server and only reduce the real price — nothing is shown as a fake “was” price.</p>
      <DiscountForm currency={s.currency} />
      <ul className="mt-10 divide-y divide-line border-y border-line bg-white text-sm">
        {rows.length === 0 && <li className="p-6 text-muted">No codes yet.</li>}
        {rows.map((d) => (
          <li key={d.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
            <div>
              <span className="font-medium tracking-wider">{d.code}</span> · {d.type === "percent" ? `${d.value}% off` : `${formatPrice(d.value, s.currency)} off`}
              <p className="text-xs text-muted">{d.usedCount} used{d.maxUses ? ` of ${d.maxUses}` : ""}{d.expiresAt ? ` · expires ${formatDate(d.expiresAt).split(",")[0]}` : ""} · {d.active ? "active" : "disabled"}</p>
            </div>
            <div className="flex gap-3">
              <form action={discountAction}><input type="hidden" name="id" value={d.id} /><button className="underline underline-offset-4">{d.active ? "Disable" : "Enable"}</button></form>
              <form action={discountAction}><input type="hidden" name="id" value={d.id} /><input type="hidden" name="op" value="delete" /><button className="text-[#8a3b2e] underline underline-offset-4">Delete</button></form>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
