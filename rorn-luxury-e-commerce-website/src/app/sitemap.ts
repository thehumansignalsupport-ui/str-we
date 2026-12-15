import type { MetadataRoute } from "next";
import { listPublishedProducts } from "@/lib/catalog";
import { siteUrl } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = siteUrl();
  const prods = await listPublishedProducts().catch(() => []);
  return [
    "", "/shop", "/about", "/faq", "/contact",
    "/policies/privacy", "/policies/terms", "/policies/refund", "/policies/licence",
  ]
    .map((p) => ({ url: `${base}${p}`, changeFrequency: "weekly" as const }))
    .concat(prods.map((p) => ({ url: `${base}/shop/${p.slug}`, changeFrequency: "weekly" as const })));
}
