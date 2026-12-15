import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { products, reviews } from "@/db/schema";
import { Stars } from "@/components/ui";
import { formatDate } from "@/lib/format";
import { reviewAction } from "../../actions";

export const metadata = { title: "Reviews" };

export default async function AdminReviews() {
  const rows = await db
    .select({ r: reviews, title: products.title })
    .from(reviews)
    .innerJoin(products, eq(products.id, reviews.productId))
    .orderBy(desc(reviews.createdAt))
    .limit(200);
  return (
    <div className="max-w-3xl">
      <h1 className="serif text-5xl">Reviews</h1>
      <p className="mt-3 text-sm text-muted">Every review comes from a verified purchase and is published immediately. Hide only spam or abusive content — please don&apos;t hide honest negative feedback; it is what makes the good reviews believable.</p>
      {rows.length === 0 ? <p className="mt-8 border border-line bg-white p-8 text-muted">No reviews yet. They appear here when customers review a purchase from their order page.</p> : (
        <ul className="mt-8 divide-y divide-line border-y border-line bg-white">
          {rows.map(({ r, title }) => (
            <li key={r.id} className="space-y-2 px-4 py-4 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p><Stars value={r.rating} /> <span className="ml-2 font-medium">{r.displayName}</span> <span className="text-muted">on {title} · {formatDate(r.createdAt)}</span></p>
                <span className={`px-2 py-0.5 text-xs ${r.status === "published" ? "bg-[#e3ead8] text-[#3f5130]" : "bg-line text-muted"}`}>{r.status}</span>
              </div>
              {r.body && <p className="text-[#3d3b36]">{r.body}</p>}
              <div className="flex gap-4">
                <form action={reviewAction}><input type="hidden" name="id" value={r.id} /><input type="hidden" name="op" value={r.status === "published" ? "hide" : "show"} /><button className="underline underline-offset-4">{r.status === "published" ? "Hide" : "Show again"}</button></form>
                <form action={reviewAction}><input type="hidden" name="id" value={r.id} /><input type="hidden" name="op" value="delete" /><button className="text-[#8a3b2e] underline underline-offset-4">Delete</button></form>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
