import Link from "next/link";
import { listProducts } from "@/lib/catalog";
import { formatPrice } from "@/lib/format";
import { getSettings } from "@/lib/settings";
import { setProductStatus, toggleFeatured } from "../../actions";

export const metadata = { title: "Products" };

export default async function AdminProducts() {
  const [list, settings] = await Promise.all([listProducts(), getSettings()]);
  const badge: Record<string, string> = { published: "bg-[#e3ead8] text-[#3f5130]", draft: "bg-cream text-muted", archived: "bg-line text-muted" };
  return (
    <div className="max-w-5xl">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="serif text-5xl">Products</h1>
        <Link href="/admin/products/new" className="btn btn-primary btn-sm">Add product</Link>
      </div>
      {list.length === 0 ? (
        <p className="mt-10 border border-line bg-white p-8 text-muted">No products yet. Click “Add product” to create your first one.</p>
      ) : (
        <ul className="mt-8 divide-y divide-line border-y border-line bg-white">
          {list.map((p) => (
            <li key={p.id} className="flex flex-wrap items-center gap-4 px-4 py-4">
              <div className="h-20 w-14 shrink-0 bg-cream">{p.coverUrl && /* eslint-disable-next-line @next/next/no-img-element */ <img src={p.coverUrl} alt="" className="h-full w-full object-cover" />}</div>
              <div className="min-w-0 flex-1">
                <Link href={`/admin/products/${p.id}`} className="serif text-2xl hover:text-accent">{p.title}</Link>
                <p className="text-sm text-muted">{formatPrice(p.priceCents, settings.currency)} · {p.categoryName ?? "No category"} · {p.sales} sold</p>
                <p className="mt-1 flex flex-wrap gap-2 text-xs">
                  <span className={`px-2 py-0.5 ${badge[p.status]}`}>{p.status}</span>
                  {p.isPlaceholder && <span className="bg-[#f0dcd6] px-2 py-0.5 text-[#8a3b2e]">development placeholder</span>}
                  {p.featured && <span className="bg-cream px-2 py-0.5 text-accent">featured</span>}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Link href={`/shop/${p.slug}`} target="_blank" className="btn btn-secondary btn-sm">Preview</Link>
                <Link href={`/admin/products/${p.id}`} className="btn btn-secondary btn-sm">Edit</Link>
                <form action={toggleFeatured}><input type="hidden" name="id" value={p.id} /><button className="btn btn-secondary btn-sm">{p.featured ? "Unfeature" : "Feature"}</button></form>
                {p.status !== "published" && !p.isPlaceholder && (
                  <form action={setProductStatus}><input type="hidden" name="id" value={p.id} /><input type="hidden" name="status" value="published" /><button className="btn btn-primary btn-sm">Publish</button></form>
                )}
                {p.status === "published" && (
                  <form action={setProductStatus}><input type="hidden" name="id" value={p.id} /><input type="hidden" name="status" value="draft" /><button className="btn btn-secondary btn-sm">Unpublish</button></form>
                )}
                {p.status !== "archived" && (
                  <form action={setProductStatus}><input type="hidden" name="id" value={p.id} /><input type="hidden" name="status" value="archived" /><button className="btn btn-secondary btn-sm">Archive</button></form>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
