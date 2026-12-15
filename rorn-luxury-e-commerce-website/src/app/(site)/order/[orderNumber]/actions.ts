"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { orderItems, orders, reviews } from "@/db/schema";
import { clientIp, rateLimit, safeEqual } from "@/lib/security";

export type ReviewState = { ok: boolean; message?: string };

export async function submitReview(_p: ReviewState, fd: FormData): Promise<ReviewState> {
  const ip = await clientIp();
  if (!rateLimit(`review:${ip}`, 10, 60 * 60_000)) return { ok: false, message: "Please try again later." };
  const orderNumber = String(fd.get("order") || "");
  const token = String(fd.get("t") || "");
  const itemId = Number(fd.get("item"));
  const rating = Number(fd.get("rating"));
  const name = String(fd.get("name") || "").trim();
  const body = String(fd.get("body") || "").trim();

  if (!Number.isInteger(rating) || rating < 1 || rating > 5) return { ok: false, message: "Please choose a rating from 1 to 5 stars." };
  if (name.length < 2 || name.length > 40) return { ok: false, message: "Please enter a display name (2–40 characters)." };
  if (body.length > 2000) return { ok: false, message: "Please keep your review under 2,000 characters." };
  if ((body.match(/https?:\/\//g) || []).length > 1) return { ok: false, message: "Please remove links from your review." };

  const [order] = await db.select().from(orders).where(eq(orders.orderNumber, orderNumber)).limit(1);
  if (!order || !safeEqual(order.accessToken, token) || order.status !== "paid") return { ok: false, message: "We couldn't verify this purchase." };
  const [item] = await db
    .select()
    .from(orderItems)
    .where(and(eq(orderItems.id, itemId), eq(orderItems.orderId, order.id)))
    .limit(1);
  if (!item || !item.productId) return { ok: false, message: "We couldn't verify this purchase." };

  // One review per purchased item (unique index) — duplicates are refused.
  const inserted = await db
    .insert(reviews)
    .values({ productId: item.productId, orderItemId: item.id, displayName: name, rating, body })
    .onConflictDoNothing()
    .returning();
  if (inserted.length === 0) return { ok: false, message: "You have already reviewed this purchase." };
  revalidatePath(`/order/${orderNumber}`);
  return { ok: true };
}
