import { and, asc, desc, eq, inArray, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  categories,
  orderItems,
  orders,
  productImages,
  products,
  reviews,
} from "@/db/schema";

export type ProductCard = {
  id: number;
  slug: string;
  title: string;
  shortDescription: string;
  priceCents: number;
  categoryName: string | null;
  categorySlug: string | null;
  coverUrl: string | null;
  coverAlt: string;
  featured: boolean;
  isPlaceholder: boolean;
  status: string;
  createdAt: Date;
  sales: number;
  ratingAvg: number | null;
  ratingCount: number;
};

/** Published, purchasable products. Placeholders are never listed publicly. */
export async function listPublishedProducts(): Promise<ProductCard[]> {
  return listProducts(and(eq(products.status, "published"), eq(products.isPlaceholder, false)));
}

export async function listProducts(where?: ReturnType<typeof and>): Promise<ProductCard[]> {
  const rows = await db
    .select({
      id: products.id,
      slug: products.slug,
      title: products.title,
      shortDescription: products.shortDescription,
      priceCents: products.priceCents,
      categoryName: categories.name,
      categorySlug: categories.slug,
      featured: products.featured,
      isPlaceholder: products.isPlaceholder,
      status: products.status,
      createdAt: products.createdAt,
    })
    .from(products)
    .leftJoin(categories, eq(categories.id, products.categoryId))
    .where(where)
    .orderBy(desc(products.createdAt));
  if (rows.length === 0) return [];
  const ids = rows.map((r) => r.id);

  const [covers, sales, ratings] = await Promise.all([
    db
      .select()
      .from(productImages)
      .where(and(inArray(productImages.productId, ids), eq(productImages.kind, "cover")))
      .orderBy(asc(productImages.sortOrder)),
    db
      .select({ productId: orderItems.productId, n: sql<number>`count(*)::int` })
      .from(orderItems)
      .innerJoin(orders, eq(orders.id, orderItems.orderId))
      .where(and(eq(orders.status, "paid"), inArray(orderItems.productId, ids)))
      .groupBy(orderItems.productId),
    db
      .select({
        productId: reviews.productId,
        avg: sql<number>`avg(${reviews.rating})::float`,
        n: sql<number>`count(*)::int`,
      })
      .from(reviews)
      .where(and(eq(reviews.status, "published"), inArray(reviews.productId, ids)))
      .groupBy(reviews.productId),
  ]);

  return rows.map((r) => {
    const cover = covers.find((c) => c.productId === r.id);
    const rating = ratings.find((x) => x.productId === r.id);
    return {
      ...r,
      coverUrl: cover?.url ?? null,
      coverAlt: cover?.alt || r.title,
      sales: sales.find((s) => s.productId === r.id)?.n ?? 0,
      ratingAvg: rating ? Math.round(rating.avg * 10) / 10 : null,
      ratingCount: rating?.n ?? 0,
    };
  });
}

export async function getProductBySlug(slug: string, opts: { includeUnpublished?: boolean } = {}) {
  const [p] = await db.select().from(products).where(eq(products.slug, slug)).limit(1);
  if (!p) return null;
  const isPublic = p.status === "published" && !p.isPlaceholder;
  if (!isPublic && !opts.includeUnpublished) return null;
  const [images, cat, revs] = await Promise.all([
    db.select().from(productImages).where(eq(productImages.productId, p.id)).orderBy(asc(productImages.sortOrder), asc(productImages.id)),
    p.categoryId ? db.select().from(categories).where(eq(categories.id, p.categoryId)).limit(1) : Promise.resolve([]),
    db
      .select({
        id: reviews.id,
        displayName: reviews.displayName,
        rating: reviews.rating,
        body: reviews.body,
        createdAt: reviews.createdAt,
      })
      .from(reviews)
      .where(and(eq(reviews.productId, p.id), eq(reviews.status, "published")))
      .orderBy(desc(reviews.createdAt)),
  ]);
  const avg = revs.length ? Math.round((revs.reduce((s, r) => s + r.rating, 0) / revs.length) * 10) / 10 : null;
  return {
    product: p,
    isPublic,
    category: cat[0] ?? null,
    cover: images.find((i) => i.kind === "cover") ?? null,
    gallery: images.filter((i) => i.kind === "gallery"),
    previews: images.filter((i) => i.kind === "preview"),
    reviews: revs,
    ratingAvg: avg,
  };
}

/** Verified reviews for the homepage (published only). */
export async function listRecentReviews(limit = 6) {
  return db
    .select({
      id: reviews.id,
      displayName: reviews.displayName,
      rating: reviews.rating,
      body: reviews.body,
      productTitle: products.title,
      productSlug: products.slug,
    })
    .from(reviews)
    .innerJoin(products, eq(products.id, reviews.productId))
    .where(and(eq(reviews.status, "published"), eq(products.status, "published")))
    .orderBy(desc(reviews.createdAt))
    .limit(limit);
}

export async function listCategoriesWithProducts() {
  const rows = await db
    .select({
      id: categories.id,
      name: categories.name,
      slug: categories.slug,
      n: sql<number>`count(${products.id})::int`,
    })
    .from(categories)
    .innerJoin(products, and(eq(products.categoryId, categories.id), eq(products.status, "published"), eq(products.isPlaceholder, false)))
    .groupBy(categories.id)
    .orderBy(asc(categories.sortOrder), asc(categories.name));
  return rows;
}
