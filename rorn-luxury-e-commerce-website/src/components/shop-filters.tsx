"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, useTransition } from "react";

type Props = {
  categories: { slug: string; name: string }[];
  showSearch: boolean;
  showPrice: boolean;
  showSort: boolean;
  showPopular: boolean;
  currencySymbol: string;
};

export function ShopFilters({ categories, showSearch, showPrice, showSort, showPopular, currencySymbol }: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();
  const [pending, start] = useTransition();
  const [q, setQ] = useState(sp.get("q") ?? "");
  const [min, setMin] = useState(sp.get("min") ?? "");
  const [max, setMax] = useState(sp.get("max") ?? "");

  useEffect(() => {
    setQ(sp.get("q") ?? "");
    setMin(sp.get("min") ?? "");
    setMax(sp.get("max") ?? "");
  }, [sp]);

  function update(patch: Record<string, string>) {
    const next = new URLSearchParams(sp.toString());
    for (const [k, v] of Object.entries(patch)) {
      if (v) next.set(k, v);
      else next.delete(k);
    }
    start(() => router.replace(`${pathname}${next.toString() ? `?${next}` : ""}`, { scroll: false }));
  }

  const cat = sp.get("category") ?? "";
  const chip = (active: boolean) =>
    `min-h-10 border px-4 text-xs uppercase tracking-[0.12em] transition-colors ${active ? "border-ink bg-ink text-white" : "border-line hover:border-ink"}`;
  const hasAny = !!(sp.get("q") || cat || sp.get("min") || sp.get("max") || sp.get("sort"));

  return (
    <div className={`border-y border-line py-5 transition-opacity ${pending ? "opacity-60" : ""}`} role="search" aria-label="Filter products">
      <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
        {showSearch && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              update({ q: q.trim() });
            }}
            className="lg:w-72"
          >
            <label htmlFor="shop-q" className="label">Search</label>
            <input id="shop-q" type="search" className="field" placeholder="Title, topic or tag" value={q} onChange={(e) => setQ(e.target.value)} />
          </form>
        )}
        {categories.length > 1 && (
          <div>
            <p className="label">Category</p>
            <div className="flex flex-wrap gap-2">
              <button className={chip(!cat)} onClick={() => update({ category: "" })} aria-pressed={!cat}>All</button>
              {categories.map((c) => (
                <button key={c.slug} className={chip(cat === c.slug)} onClick={() => update({ category: c.slug })} aria-pressed={cat === c.slug}>{c.name}</button>
              ))}
            </div>
          </div>
        )}
        {showPrice && (
          <form
            className="flex items-end gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              update({ min, max });
            }}
          >
            <div>
              <label htmlFor="pmin" className="label">Min {currencySymbol}</label>
              <input id="pmin" inputMode="decimal" className="field !w-24" value={min} onChange={(e) => setMin(e.target.value)} placeholder="0" />
            </div>
            <div>
              <label htmlFor="pmax" className="label">Max {currencySymbol}</label>
              <input id="pmax" inputMode="decimal" className="field !w-24" value={max} onChange={(e) => setMax(e.target.value)} placeholder="Any" />
            </div>
            <button className="btn btn-secondary btn-sm">Set</button>
          </form>
        )}
        {showSort && (
          <div>
            <label htmlFor="sort" className="label">Sort by</label>
            <select id="sort" className="field lg:!w-56" value={sp.get("sort") ?? "newest"} onChange={(e) => update({ sort: e.target.value === "newest" ? "" : e.target.value })}>
              <option value="newest">Newest</option>
              <option value="price-asc">Price — Low to High</option>
              <option value="price-desc">Price — High to Low</option>
              {showPopular && <option value="popular">Most Popular</option>}
            </select>
          </div>
        )}
      </div>
      {hasAny && (
        <button className="link-quiet mt-4" onClick={() => start(() => router.replace(pathname, { scroll: false }))}>Clear all filters</button>
      )}
    </div>
  );
}
