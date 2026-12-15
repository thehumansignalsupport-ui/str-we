import Link from "next/link";
import { Suspense } from "react";
import { ShopFilters } from "@/components/shop-filters";
import { Cover, ProductCardView } from "@/components/ui";
import { listCategoriesWithProducts, listPublishedProducts } from "@/lib/catalog";
import { formatPrice } from "@/lib/format";
import { getSettings } from "@/lib/settings";

export const metadata = {
  title: "Shop",
  description: "Browse the Rorn collection of eBooks and educational digital guides. Preview sample pages before you buy.",
};

type SP = Promise<Record<string, string | string[] | undefined>>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

export default async function ShopPage({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const q = one(sp.q).trim().toLowerCase().slice(0, 80);
  const category = one(sp.category);
  const sort = one(sp.sort);
  const min = parseFloat(one(sp.min));
  const max = parseFloat(one(sp.max));

  const [settings, all, cats] = await Promise.all([getSettings(), listPublishedProducts(), listCategoriesWithProducts()]);
  const currency = settings.currency;
  const symbol = (0).toLocaleString("en-GB", { style: "currency", currency, minimumFractionDigits: 0 }).replace(/[\d.,\s]/g, "");

  let list = all.filter((p) => {
    if (category && p.categorySlug !== category) return false;
    if (q) {
      const hay = `${p.title} ${p.shortDescription} ${p.categoryName ?? ""}`.toLowerCase();
      if (!q.split(/\s+/).every((w) => hay.includes(w))) return false;
    }
    if (!Number.isNaN(min) && p.priceCents < min * 100) return false;
    if (!Number.isNaN(max) && p.priceCents > max * 100) return false;
    return true;
  });
  const hasSales = all.some((p) => p.sales > 0);
  list = [...list].sort((a, b) => {
    if (sort === "price-asc") return a.priceCents - b.priceCents;
    if (sort === "price-desc") return b.priceCents - a.priceCents;
    if (sort === "popular" && hasSales) return b.sales - a.sales || b.createdAt.getTime() - a.createdAt.getTime();
    return b.createdAt.getTime() - a.createdAt.getTime();
  });

  const filtering = !!(q || category || sort || !Number.isNaN(min) || !Number.isNaN(max));
  const showFilters = all.length >= 2 || filtering;

  return (
    <div className="wrap pt-12 md:pt-20">
      <header className="mb-10 md:mb-14">
        <p className="eyebrow mb-4">Shop</p>
        <h1 className="display text-6xl md:text-8xl">The Collection</h1>
        <p className="mt-5 max-w-md text-muted">Digital eBooks and educational guides. Every title has a clear description, specifications and sample pages.</p>
      </header>

      {showFilters && (
        <Suspense>
          <ShopFilters
            categories={cats.map((c) => ({ slug: c.slug, name: c.name }))}
            showSearch={all.length >= 2 || !!q}
            showPrice={all.length >= 4}
            showSort={all.length >= 2}
            showPopular={hasSales}
            currencySymbol={symbol}
          />
        </Suspense>
      )}

      {all.length > 0 && filtering && (
        <p className="mt-6 text-sm text-muted" role="status">
          {list.length} {list.length === 1 ? "result" : "results"}{q ? ` for “${one(sp.q).trim()}”` : ""}
        </p>
      )}

      <div className="mt-10">
        {all.length === 0 ? (
          <div className="border-y border-line py-24 text-center">
            <p className="serif text-4xl">The first titles are on their way.</p>
            <p className="mx-auto mt-4 max-w-md text-muted">There is nothing to buy just yet. Please check back soon.</p>
          </div>
        ) : list.length === 0 ? (
          <div className="border-y border-line py-20 text-center">
            <p className="serif text-3xl">Nothing matches that search.</p>
            <p className="mx-auto mt-3 max-w-md text-muted">Try a different word, or clear the filters to see everything in the collection.</p>
            <Link href="/shop" className="btn btn-secondary mt-8">Clear filters</Link>
          </div>
        ) : list.length === 1 && all.length === 1 ? (
          <article className="group grid items-center gap-10 border-b border-line pb-14 md:grid-cols-12 md:gap-16">
            <Link href={`/shop/${list[0].slug}`} className="md:col-span-5" aria-label={`View ${list[0].title}`}>
              <Cover url={list[0].coverUrl} alt={list[0].coverAlt} />
            </Link>
            <div className="md:col-span-6 md:col-start-7">
              {list[0].categoryName && <p className="eyebrow">{list[0].categoryName}</p>}
              <h2 className="display mt-3 text-5xl md:text-6xl">{list[0].title}</h2>
              <p className="mt-5 max-w-md text-muted">{list[0].shortDescription}</p>
              <p className="serif mt-8 text-4xl">{formatPrice(list[0].priceCents, currency)}</p>
              <p className="mt-1 text-xs text-muted">Available now · Digital download</p>
              <Link href={`/shop/${list[0].slug}`} className="btn btn-primary mt-8">View Product</Link>
              <p className="mt-10 text-sm text-muted">More titles will be added to the collection over time.</p>
            </div>
          </article>
        ) : (
          <div className="grid grid-cols-1 gap-x-8 gap-y-14 min-[560px]:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {list.map((p, n) => <ProductCardView key={p.id} p={p} currency={currency} priority={n < 4} />)}
          </div>
        )}
      </div>
    </div>
  );
}
