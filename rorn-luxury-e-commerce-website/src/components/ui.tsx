import Link from "next/link";
import type { ProductCard } from "@/lib/catalog";
import { formatPrice } from "@/lib/format";

export function Stars({ value, size = 14 }: { value: number; size?: number }) {
  return (
    <span className="inline-flex gap-0.5 text-accent" role="img" aria-label={`${value} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <svg key={n} width={size} height={size} viewBox="0 0 20 20" aria-hidden="true" fill={n <= Math.round(value) ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.2">
          <path d="M10 2.5l2.3 4.9 5.2.7-3.8 3.7.9 5.3L10 14.6l-4.6 2.5.9-5.3L2.5 8.1l5.2-.7z" />
        </svg>
      ))}
    </span>
  );
}

export function Cover({ url, alt, className = "" }: { url: string | null; alt: string; className?: string }) {
  return (
    <div className={`zoom-frame relative aspect-[3/4] ${className}`}>
      {url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={url} alt={alt} loading="lazy" decoding="async" className="h-full w-full object-cover" />
      ) : (
        <div className="flex h-full items-center justify-center p-6 text-center">
          <span className="serif text-2xl text-muted">{alt}</span>
        </div>
      )}
    </div>
  );
}

export function ProductCardView({ p, currency, priority = false }: { p: ProductCard; currency: string; priority?: boolean }) {
  return (
    <article className="group flex flex-col">
      <Link href={`/shop/${p.slug}`} className="block" aria-label={`View ${p.title}`}>
        <div className="zoom-frame relative aspect-[3/4]">
          {p.coverUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={p.coverUrl} alt={p.coverAlt} loading={priority ? "eager" : "lazy"} decoding="async" className="h-full w-full object-cover" />
          ) : (
            <div className="flex h-full items-center justify-center p-6 text-center"><span className="serif text-2xl text-muted">{p.title}</span></div>
          )}
        </div>
      </Link>
      <div className="mt-5 flex flex-1 flex-col">
        {p.categoryName && <p className="eyebrow">{p.categoryName}</p>}
        <h3 className="serif mt-2 text-[1.7rem] leading-[1.1]">
          <Link href={`/shop/${p.slug}`} className="hover:text-accent">{p.title}</Link>
        </h3>
        <p className="mt-2 line-clamp-2 text-sm text-muted">{p.shortDescription}</p>
        <div className="mt-auto flex items-center justify-between gap-4 pt-5">
          <div className="flex items-center gap-3">
            <span className="text-[0.95rem] font-medium">{formatPrice(p.priceCents, currency)}</span>
            {p.ratingAvg !== null && (
              <span className="flex items-center gap-1.5 text-xs text-muted"><Stars value={p.ratingAvg} size={12} />({p.ratingCount})</span>
            )}
          </div>
          <Link href={`/shop/${p.slug}`} className="link-quiet">View Product</Link>
        </div>
      </div>
    </article>
  );
}

/** Renders policy-style text: blank line = paragraph, "## " = heading. */
export function RichText({ text }: { text: string }) {
  const blocks = text.split(/\n{2,}/).map((b) => b.trim()).filter(Boolean);
  return (
    <div className="prose-rorn">
      {blocks.flatMap((b, i) => {
        const lines = b.split("\n");
        return lines.map((line, j) =>
          line.startsWith("## ") ? (
            <h2 key={`${i}-${j}`}>{line.slice(3)}</h2>
          ) : (
            <p key={`${i}-${j}`}>{line}</p>
          ),
        );
      })}
    </div>
  );
}

export function SectionHeading({ eyebrow, title, className = "" }: { eyebrow?: string; title: string; className?: string }) {
  return (
    <div className={className}>
      {eyebrow && <p className="eyebrow mb-4">{eyebrow}</p>}
      <h2 className="display text-[2.6rem] md:text-6xl">{title}</h2>
    </div>
  );
}
