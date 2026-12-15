import Link from "next/link";
import { and, asc, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { productImages } from "@/db/schema";
import { Accordion } from "@/components/accordion";
import { PreviewShelf } from "@/components/media";
import { ProductCardView, Stars, Cover } from "@/components/ui";
import { listPublishedProducts, listRecentReviews, type ProductCard } from "@/lib/catalog";
import { formatPrice } from "@/lib/format";
import { getSettings } from "@/lib/settings";

export const metadata = {
  title: { absolute: "Rorn — Knowledge, beautifully simplified" },
  description: "Thoughtfully designed digital resources for curious minds. Preview sample pages, pay securely and download instantly.",
};

function Collection({ products, currency }: { products: ProductCard[]; currency: string }) {
  if (products.length === 0) {
    return (
      <div className="border-y border-line py-20 text-center">
        <p className="serif text-3xl md:text-4xl">The first titles are on their way.</p>
        <p className="mx-auto mt-4 max-w-md text-muted">There is nothing to buy just yet. Check back soon, or get in touch if you would like to know when something new arrives.</p>
        <Link href="/contact" className="btn btn-secondary mt-8">Contact Rorn</Link>
      </div>
    );
  }
  if (products.length === 1) {
    const p = products[0];
    return (
      <article className="group grid items-center gap-10 border-y border-line py-12 md:grid-cols-12 md:gap-16 md:py-16">
        <Link href={`/shop/${p.slug}`} className="md:col-span-5 md:col-start-2" aria-label={`View ${p.title}`}>
          <Cover url={p.coverUrl} alt={p.coverAlt} />
        </Link>
        <div className="md:col-span-5">
          {p.categoryName && <p className="eyebrow">{p.categoryName}</p>}
          <h3 className="display mt-3 text-5xl md:text-6xl">{p.title}</h3>
          <p className="mt-5 max-w-md text-muted">{p.shortDescription}</p>
          {p.ratingAvg !== null && (
            <p className="mt-4 flex items-center gap-2 text-sm text-muted"><Stars value={p.ratingAvg} />{p.ratingAvg} ({p.ratingCount})</p>
          )}
          <p className="serif mt-8 text-4xl">{formatPrice(p.priceCents, currency)}</p>
          <p className="mt-1 text-xs text-muted">Digital download · instant delivery after payment</p>
          <Link href={`/shop/${p.slug}`} className="btn btn-primary mt-8">View Product</Link>
        </div>
      </article>
    );
  }
  const cols = products.length === 2 ? "md:grid-cols-2 md:max-w-3xl" : products.length === 3 ? "md:grid-cols-3" : "md:grid-cols-2 lg:grid-cols-4";
  return (
    <div className={`grid gap-x-8 gap-y-14 sm:grid-cols-2 ${cols}`}>
      {products.slice(0, 8).map((p, n) => <ProductCardView key={p.id} p={p} currency={currency} priority={n < 2} />)}
    </div>
  );
}

export default async function HomePage() {
  const [settings, all, reviewList] = await Promise.all([getSettings(), listPublishedProducts(), listRecentReviews(6)]);
  const products = [...all].sort((a, b) => Number(b.featured) - Number(a.featured) || b.createdAt.getTime() - a.createdAt.getTime());

  const previewRows = products.length
    ? await db
        .select()
        .from(productImages)
        .where(and(inArray(productImages.productId, products.map((p) => p.id)), eq(productImages.kind, "preview")))
        .orderBy(asc(productImages.sortOrder), asc(productImages.id))
    : [];
  const showcase = products.find((p) => previewRows.some((r) => r.productId === p.id));
  const showcasePages = showcase ? previewRows.filter((r) => r.productId === showcase.id).slice(0, 6) : [];

  return (
    <>
      {/* HERO */}
      <section className="wrap grid items-center gap-10 pb-16 pt-10 md:grid-cols-12 md:gap-8 md:pb-28 md:pt-20">
        <div className="md:col-span-5">
          <p className="eyebrow reveal">Digital eBooks &amp; guides</p>
          <h1 className="display reveal mt-6 text-[3.4rem] sm:text-7xl lg:text-[5.6rem]" style={{ "--d": "80ms" } as React.CSSProperties}>
            {settings.heroHeadline}
          </h1>
          <p className="reveal mt-7 max-w-sm text-lg text-muted" style={{ "--d": "180ms" } as React.CSSProperties}>{settings.heroText}</p>
          <div className="reveal mt-10 flex flex-wrap items-center gap-x-8 gap-y-5" style={{ "--d": "280ms" } as React.CSSProperties}>
            <Link href="/shop" className="btn btn-primary">{settings.heroCta}</Link>
            <Link href="/about" className="link-quiet">Discover Rorn</Link>
          </div>
        </div>
        <div className="reveal md:col-span-7 md:col-start-6" style={{ "--d": "200ms" } as React.CSSProperties}>
          <div className="relative ml-auto aspect-[4/5] max-h-[78vh] w-full overflow-hidden bg-cream md:aspect-[5/6]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/images/hero.jpg" alt="A linen-bound book and a tablet showing a calm, minimal page layout on a warm stone surface in natural light" fetchPriority="high" className="h-full w-full object-cover" />
          </div>
        </div>
      </section>

      {/* COLLECTION */}
      <section className="wrap pt-6 md:pt-12" aria-labelledby="collection">
        <div className="mb-12 flex items-end justify-between gap-6">
          <h2 id="collection" className="display text-5xl md:text-6xl">The Collection</h2>
          {products.length > 1 && <Link href="/shop" className="link-quiet hidden sm:inline">View all</Link>}
        </div>
        <Collection products={products} currency={settings.currency} />
      </section>

      {/* PRODUCT EXPERIENCE */}
      {showcase && showcasePages.length > 0 && (
        <section className="wrap pt-28 md:pt-40" aria-labelledby="inside">
          <div className="grid gap-12 md:grid-cols-12 md:gap-10">
            <div className="md:col-span-4">
              <p className="eyebrow mb-4">Inside {showcase.title}</p>
              <h2 id="inside" className="display text-5xl md:text-6xl">A closer look inside.</h2>
              <p className="mt-6 max-w-sm text-muted">
                These are real sample pages from the product, chosen so you can judge the layout, the writing and the level of detail before you buy. Tap a page to zoom in.
              </p>
              <Link href={`/shop/${showcase.slug}`} className="link-quiet mt-8 inline-block">See what&apos;s included</Link>
            </div>
            <div className="md:col-span-7 md:col-start-6">
              <PreviewShelf images={showcasePages.map((r) => ({ url: r.url, alt: r.alt || `Sample page from ${showcase.title}`, kind: "preview" as const }))} title={showcase.title} columns={showcasePages.length > 2 ? 3 : 2} />
            </div>
          </div>
        </section>
      )}

      {/* WHY RORN */}
      <section className="wrap pt-28 md:pt-40" aria-labelledby="why">
        <h2 id="why" className="eyebrow mb-10">Why Rorn</h2>
        <div className="grid border-t border-line md:grid-cols-3">
          {[
            ["Thoughtfully designed", "Clear layouts that make information easier to understand."],
            ["Made for convenience", "Digital resources accessible whenever needed."],
            ["Know what you're buying", "Preview selected pages before purchasing."],
          ].map(([t, d], n) => (
            <div key={t} className={`border-b border-line py-10 md:border-b-0 md:py-12 ${n > 0 ? "md:border-l md:pl-10" : ""} ${n < 2 ? "md:pr-10" : ""}`}>
              <p className="serif text-sm text-accent">0{n + 1}</p>
              <h3 className="serif mt-3 text-3xl">{t}</h3>
              <p className="mt-3 max-w-xs text-muted">{d}</p>
            </div>
          ))}
        </div>
      </section>

      {/* REVIEWS — only rendered when genuine reviews exist */}
      {reviewList.length > 0 && (
        <section className="wrap pt-28 md:pt-40" aria-labelledby="reviews">
          <h2 id="reviews" className="display mb-12 text-5xl md:text-6xl">Reader reviews</h2>
          <ul className="grid gap-x-12 gap-y-12 border-t border-line pt-10 md:grid-cols-2 lg:grid-cols-3">
            {reviewList.map((r) => (
              <li key={r.id}>
                <Stars value={r.rating} />
                {r.body && <blockquote className="serif mt-4 text-2xl leading-snug">“{r.body}”</blockquote>}
                <p className="mt-4 text-sm">{r.displayName}</p>
                <p className="text-xs text-muted">
                  <Link href={`/shop/${r.productSlug}`} className="hover:text-ink">{r.productTitle}</Link> · Verified purchase
                </p>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* FAQ */}
      <section className="wrap grid gap-10 pt-28 md:grid-cols-12 md:pt-40" aria-labelledby="faq">
        <div className="md:col-span-4">
          <p className="eyebrow mb-4">Questions</p>
          <h2 id="faq" className="display text-5xl md:text-6xl">Good to know.</h2>
          <Link href="/contact" className="link-quiet mt-8 inline-block">Ask us something else</Link>
        </div>
        <div className="md:col-span-7 md:col-start-6"><Accordion items={settings.faq} /></div>
      </section>
    </>
  );
}
