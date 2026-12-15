import { asc, count, eq } from "drizzle-orm";
import { db } from "@/db";
import { categories, products } from "@/db/schema";
import { addCategory, deleteCategory } from "../../actions";

export const metadata = { title: "Categories" };

export default async function AdminCategories() {
  const rows = await db
    .select({ id: categories.id, name: categories.name, slug: categories.slug, n: count(products.id) })
    .from(categories)
    .leftJoin(products, eq(products.categoryId, categories.id))
    .groupBy(categories.id)
    .orderBy(asc(categories.name));
  return (
    <div className="max-w-2xl">
      <h1 className="serif text-5xl">Categories</h1>
      <p className="mt-3 text-sm text-muted">Categories appear as shop filters automatically once they contain published products. Add new ones here as you introduce new product types (templates, planners, workbooks…).</p>
      <form action={addCategory} className="mt-8 flex gap-3">
        <label className="sr-only" htmlFor="cn">New category name</label>
        <input id="cn" name="name" className="field" placeholder="New category name, e.g. Planners" required maxLength={60} />
        <button className="btn btn-primary btn-sm">Add</button>
      </form>
      <ul className="mt-8 divide-y divide-line border-y border-line bg-white">
        {rows.length === 0 && <li className="p-6 text-muted">No categories yet.</li>}
        {rows.map((c) => (
          <li key={c.id} className="flex items-center justify-between gap-4 px-4 py-3 text-sm">
            <span>{c.name} <span className="text-muted">· {c.n} product{c.n === 1 ? "" : "s"}</span></span>
            <form action={deleteCategory}><input type="hidden" name="id" value={c.id} /><button className="text-[#8a3b2e] underline underline-offset-4">Delete</button></form>
          </li>
        ))}
      </ul>
    </div>
  );
}
