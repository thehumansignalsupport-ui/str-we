import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Accordion } from "@/components/accordion";
import { PreviewShelf, ProductGallery, type Img } from "@/components/media";
import { PurchaseButtons, StickyBuy } from "@/components/product-actions";
import { ProductCardView, Stars } from "@/components/ui";
import { getProductBySlug, listPublishedProducts } from "@/lib/catalog";
import { formatDate, formatPrice, siteUrl } from "@/lib/format";
import { getAdmin } from "@/lib/auth";
import { getSettings } from "@/lib/settings";

type Params = Promise<{ slug: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { slug } = await params;
  const data = await getProductBySlug(slug);
  if (!data) return { title: "Product not found", robots: { index: false } };
  const { product, cover } = data;
  return {
    title: product.title,
    description: product.shortDescription.slice(0, 160),
    alternates: { canonical: `/shop/${product.slug}` },
    openGraph: {
      title: product.title,
      description: product.shortDescription.slice(0, 200),
      type: "website",
      images: cover ? [{ url: cover.url, alt: cover.alt || product.title }] : ["/images/hero.jpg"],
    },
  };
}

function List({ items, numbered }: { items: string[]; numbered?: boolean }) {
  return (
    <ul className="divide-y divide-line border-y border-line">
      {items.map((t, i) => (
        <li key={i} className="flex gap-5 py-4">
          <span className="serif w-6 shrink-0 text-accent">{numbered ? i + 1 : "—"}</span>
          <span className="text-[0.97rem] text-[#3d3b36]">{t}</span>
        </li>
      ))}
    </ul>
  );
}

export default async function ProductPage({ params }: { params: Params }) {
  const { slug } = await params;
  const admin = await getAdmin();
  const data = await getProductBySlug(slug, { includeUnpublished: !!admin });
  if (!data) notFound();
  const { product: p, category, cover, gallery, previews, reviews, ratingAvg, isPublic } = data;
  const [settings, others] = await Promise.all([getSettings(), listPublishedProducts()]);
  const currency = settings.currency;
  const related = others.filter((o) => o.id !== p.id && (!category || o.categorySlug === category.slug)).slice(0, 3);
  const relatedFinal = related.length ? related : others.filter((o) => o.id !== p.id).slice(0, 3);

  const images: Img[] = [
    ...(cover ? [{ url: cover.url, alt: cover.alt || `${p.title} cover`, kind: "cover" as const }] : []),
    ...gallery.map((g) => ({ url: g.url, alt: g.alt || `${p.title} — image`, kind: "gallery" as const })),
    ...previews.map((g, n) => ({ url: g.url, alt: g.alt || `${p.title} — sample page ${n + 1}`, kind: "preview" as const })),
  ];
  const cartItem = { id: p.id, slug: p.slug, title: p.title, priceCents: p.priceCents, image: cover?.url ?? null };

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: p.title,
    description: p.shortDescription,
    image: images.slice(0, 1).map((i) => siteUrl() + i.url),
    category: category?.name,
    url: `${siteUrl()}/shop/${p.slug}`,
    brand: { "@type": "Brand", name: "Rorn" },
    offers: {
      "@type": "Offer",
      price: (p.priceCents / 100).toFixed(2),
      priceCurrency: currency,
      availability: "https://schema.org/InStock",
      url: `${siteUrl()}/shop/${p.slug}`,
    },
    ...(reviews.length > 0 && ratingAvg !== null
      ? { aggregateRating: { "@type": "AggregateRating", ratingValue: ratingAvg, reviewCount: reviews.length } }
      : {}),
  };

  const specs: [string, string][] = [
    ["Format", p.fileFormat],
    ...(p.pageCount ? ([["Pages", String(p.pageCount)]] as [string, string][]) : []),
    ["Language", p.language],
    ["Delivery", "Instant digital download after payment confirmation"],
    ...(p.compatibility ? ([["Works with", p.compatibility]] as [string, string][]) : []),
  ];

  return (
    <>
      {isPublic && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />}
      {!isPublic && (
        <div className="bg-ink px-4 py-2 text-center text-xs uppercase tracking-[0.14em] text-white">
          Admin preview — {p.isPlaceholder ? "development placeholder" : p.status} · not visible to customers
        </div>
      )}

      <nav aria-label="Breadcrumb" className="wrap pt-8 text-xs text-muted">
        <Link href="/shop" className="hover:text-ink">Shop</Link>
        {category && <> <span aria-hidden>/</span> <Link href={`/shop?category=${category.slug}`} className="hover:text-ink">{category.name}</Link></>}
        <span aria-hidden> /</span> <span className="text-ink">{p.title}</span>
      </nav>

      <section className="wrap grid gap-10 pb-6 pt-8 md:grid-cols-12 md:gap-14 lg:gap-20">
        <div className="md:col-span-6">
          <div className="md:sticky md:top-28">
            <ProductGallery images={images} title={p.title} />
          </div>
        </div>

        <div className="md:col-span-6 lg:col-span-5">
          {category && <p className="eyebrow">{category.name}</p>}
          <h1 className="display mt-3 text-[2.8rem] sm:text-6xl">{p.title}</h1>
          {ratingAvg !== null && (
            <a href="#reviews" className="mt-4 inline-flex items-center gap-2 text-sm text-muted hover:text-ink">
              <Stars value={ratingAvg} /> {ratingAvg} · {reviews.length} {reviews.length === 1 ? "review" : "reviews"}
            </a>
          )}
          <p className="serif mt-6 text-4xl">{formatPrice(p.priceCents, currency)}</p>
          <p className="mt-1 text-xs text-muted">One-time payment · no subscription · no hidden charges. Taxes, where applicable, are shown before you pay.</p>
          <p className="mt-6 text-[1.02rem] text-[#3d3b36]">{p.shortDescription}</p>

          {p.benefits.length > 0 && (
            <ul className="mt-6 space-y-2 text-sm">
              {p.benefits.map((b, i) => (
                <li key={i} className="flex gap-3"><span aria-hidden className="mt-[0.7em] h-px w-4 shrink-0 bg-accent" />{b}</li>
              ))}
            </ul>
          )}

          <div className="mt-9">
            <PurchaseButtons item={cartItem} hasPreview={previews.length > 0} disabled={!isPublic} />
          </div>

          <ul className="mt-7 space-y-2 border-t border-line pt-6 text-sm text-muted">
            <li><strong className="font-medium text-ink">Digital download.</strong> No physical item will be shipped.</li>
            <li>Your download is available on your order page as soon as payment is confirmed; a receipt is emailed to you.</li>
            <li>Secure payment through Stripe. We never see or store your card details.</li>
            <li>Questions about refunds? Read our <Link href="/policies/refund" className="link-quiet">Refund Policy</Link>.</li>
          </ul>

          <dl className="mt-8 border-t border-line text-sm">
            {specs.map(([k, v]) => (
              <div key={k} className="grid grid-cols-[7rem_1fr] gap-4 border-b border-line py-3">
                <dt className="text-muted">{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {/* Detail sections */}
      <div className="wrap mt-20 grid gap-16 md:mt-28 md:grid-cols-12">
        {p.description && (
          <section className="md:col-span-5" aria-labelledby="about">
            <h2 id="about" className="display text-4xl md:text-5xl">About this product</h2>
            <div className="mt-6 space-y-4 text-[#3d3b36]">
              {p.description.split(/\n{2,}/).map((para, i) => <p key={i}>{para}</p>)}
            </div>
          </section>
        )}
        <div className={`space-y-14 ${p.description ? "md:col-span-6 md:col-start-7" : "md:col-span-8"}`}>
          {p.learn.length > 0 && (
            <section aria-labelledby="learn">
              <h2 id="learn" className="serif mb-5 text-3xl">What you will learn</h2>
              <List items={p.learn} numbered />
            </section>
          )}
          {p.included.length > 0 && (
            <section aria-labelledby="included">
              <h2 id="included" className="serif mb-5 text-3xl">What&apos;s included</h2>
              <List items={p.included} />
            </section>
          )}
          {p.audience.length > 0 && (
            <section aria-labelledby="who">
              <h2 id="who" className="serif mb-5 text-3xl">Who this is for</h2>
              <List items={p.audience} />
            </section>
          )}
        </div>
      </div>

      {previews.length > 0 && (
        <section className="wrap mt-24 md:mt-32" aria-labelledby="preview">
          <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
            <h2 id="preview" className="display text-4xl md:text-5xl">Product preview</h2>
            <p className="max-w-xs text-sm text-muted">Selected sample pages from the product. The full file is delivered after purchase.</p>
          </div>
          <PreviewShelf images={images.filter((i) => i.kind === "preview")} title={p.title} />
        </section>
      )}

      {p.faq.length > 0 && (
        <section className="wrap mt-24 grid gap-10 md:mt-32 md:grid-cols-12" aria-labelledby="pfaq">
          <h2 id="pfaq" className="display text-4xl md:col-span-4 md:text-5xl">Questions about this product</h2>
          <div className="md:col-span-7 md:col-start-6"><Accordion items={p.faq} /></div>
        </section>
      )}

      {reviews.length > 0 && (
        <section id="reviews" className="wrap mt-24 scroll-mt-28 md:mt-32" aria-labelledby="rv">
          <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
            <h2 id="rv" className="display text-4xl md:text-5xl">Customer reviews</h2>
            {ratingAvg !== null && <p className="flex items-center gap-3 text-sm text-muted"><Stars value={ratingAvg} size={16} /> {ratingAvg} average from {reviews.length} {reviews.length === 1 ? "review" : "reviews"}</p>}
          </div>
          <ul className="divide-y divide-line border-y border-line">
            {reviews.map((r) => (
              <li key={r.id} className="grid gap-3 py-8 md:grid-cols-12">
                <div className="md:col-span-3">
                  <p className="text-sm font-medium">{r.displayName}</p>
                  <p className="text-xs text-muted">Verified purchase · {formatDate(r.createdAt).split(",")[0]}</p>
                </div>
                <div className="md:col-span-8">
                  <Stars value={r.rating} />
                  {r.body && <p className="mt-3 max-w-2xl text-[#3d3b36]">{r.body}</p>}
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      {relatedFinal.length > 0 && (
        <section className="wrap mt-24 md:mt-32" aria-labelledby="related">
          <h2 id="related" className="display mb-10 text-4xl md:text-5xl">You may also like</h2>
          <div className="grid gap-x-8 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
            {relatedFinal.map((r) => <ProductCardView key={r.id} p={r} currency={currency} />)}
          </div>
        </section>
      )}

      {isPublic && <StickyBuy item={cartItem} currency={currency} />}
    </>
  );
}
