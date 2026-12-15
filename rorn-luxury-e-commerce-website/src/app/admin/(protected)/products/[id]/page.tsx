import { asc, eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db } from "@/db";
import { categories, productImages, products } from "@/db/schema";
import { ProductForm } from "../product-form";

export const metadata = { title: "Edit product" };

export default async function EditProduct({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const pid = Number(id);
  if (!Number.isInteger(pid)) notFound();
  const [p] = await db.select().from(products).where(eq(products.id, pid));
  if (!p) notFound();
  const [imgs, cats] = await Promise.all([
    db.select().from(productImages).where(eq(productImages.productId, pid)).orderBy(asc(productImages.sortOrder), asc(productImages.id)),
    db.select({ id: categories.id, name: categories.name }).from(categories).orderBy(asc(categories.name)),
  ]);
  return (
    <div>
      <h1 className="serif mb-2 text-5xl">{p.title}</h1>
      <p className="mb-10 text-sm text-muted">Editing · <a className="underline" target="_blank" href={`/shop/${p.slug}`}>open product page ↗</a></p>
      <ProductForm
        id={p.id}
        categories={cats}
        initial={{
          title: p.title, slug: p.slug, shortDescription: p.shortDescription, description: p.description, categoryId: p.categoryId,
          tags: p.tags, price: (p.priceCents / 100).toFixed(2), status: p.status, featured: p.featured, isPlaceholder: p.isPlaceholder,
          fileFormat: p.fileFormat, pageCount: p.pageCount ? String(p.pageCount) : "", language: p.language, compatibility: p.compatibility,
          benefits: p.benefits, learn: p.learn, included: p.included, audience: p.audience, faq: p.faq,
          cover: imgs.find((i) => i.kind === "cover")?.url ?? null,
          gallery: imgs.filter((i) => i.kind === "gallery").map((i) => i.url),
          previews: imgs.filter((i) => i.kind === "preview").map((i) => i.url),
          file: p.filePath ? { key: p.filePath, name: p.fileName ?? p.filePath, size: p.fileSize ?? 0 } : null,
        }}
      />
    </div>
  );
}
