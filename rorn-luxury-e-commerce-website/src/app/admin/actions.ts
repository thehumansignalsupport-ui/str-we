"use server";

import { count, eq, ne, and } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/db";
import {
  adminUsers,
  categories,
  contactMessages,
  discountCodes,
  orders,
  productImages,
  products,
  reviews,
  type FaqItem,
} from "@/db/schema";
import { createSession, destroySession, hashPassword, requireAdmin, verifyPassword } from "@/lib/auth";
import { isEmail, slugify } from "@/lib/format";
import { sendOrderEmail } from "@/lib/orders";
import { clientIp, rateLimit, safeEqual } from "@/lib/security";
import { saveSettings, type Settings } from "@/lib/settings";
import { createRefund, stripeConfigured } from "@/lib/stripe";

export type FormState = { ok?: boolean; error?: string; message?: string };

/* ------------------------------ Authentication ------------------------------ */

export async function login(_p: FormState, fd: FormData): Promise<FormState> {
  const email = String(fd.get("email") || "").trim().toLowerCase();
  const password = String(fd.get("password") || "");
  const ip = await clientIp();
  if (!rateLimit(`login:${ip}`, 10, 15 * 60_000) || !rateLimit(`login-e:${email}`, 8, 15 * 60_000)) {
    return { error: "Too many sign-in attempts. Please wait 15 minutes and try again." };
  }
  const [u] = await db.select().from(adminUsers).where(eq(adminUsers.email, email)).limit(1);
  // Always run a hash comparison so timing doesn't reveal whether the account exists.
  const ok = await verifyPassword(password, u?.passwordHash ?? "00:00");
  if (!u || !ok) return { error: "Incorrect email or password." };
  await createSession(u.id);
  redirect("/admin");
}

export async function setupAdmin(_p: FormState, fd: FormData): Promise<FormState> {
  const ip = await clientIp();
  if (!rateLimit(`setup:${ip}`, 6, 15 * 60_000)) return { error: "Too many attempts. Please wait and try again." };
  const [{ n }] = await db.select({ n: count() }).from(adminUsers);
  if (n > 0) return { error: "An admin already exists. Please sign in." };
  const key = process.env.ADMIN_SETUP_KEY || "";
  if (key.length < 12 || !safeEqual(String(fd.get("key") || ""), key)) return { error: "That setup key is not correct." };
  const email = String(fd.get("email") || "").trim().toLowerCase();
  const password = String(fd.get("password") || "");
  if (!isEmail(email)) return { error: "Please enter a valid email address." };
  if (password.length < 12) return { error: "Choose a password with at least 12 characters." };
  if (password !== String(fd.get("confirm") || "")) return { error: "The passwords don't match." };
  const [u] = await db.insert(adminUsers).values({ email, passwordHash: await hashPassword(password) }).returning();
  await createSession(u.id);
  redirect("/admin");
}

export async function logout() {
  await destroySession();
  redirect("/admin/login");
}

export async function changePassword(_p: FormState, fd: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const [u] = await db.select().from(adminUsers).where(eq(adminUsers.id, admin.id)).limit(1);
  if (!(await verifyPassword(String(fd.get("current") || ""), u.passwordHash))) return { error: "Your current password is incorrect." };
  const next = String(fd.get("next") || "");
  if (next.length < 12) return { error: "Choose a password with at least 12 characters." };
  await db.update(adminUsers).set({ passwordHash: await hashPassword(next) }).where(eq(adminUsers.id, admin.id));
  return { ok: true, message: "Password updated." };
}

/* --------------------------------- Products --------------------------------- */

export type ProductPayload = {
  id?: number;
  title: string;
  slug: string;
  shortDescription: string;
  description: string;
  categoryId: number | null;
  newCategory: string;
  tags: string[];
  price: string;
  status: "draft" | "published" | "archived";
  featured: boolean;
  isPlaceholder: boolean;
  fileFormat: string;
  pageCount: string;
  language: string;
  compatibility: string;
  benefits: string[];
  learn: string[];
  included: string[];
  audience: string[];
  faq: FaqItem[];
  cover: string | null;
  gallery: string[];
  previews: string[];
  file: { key: string; name: string; size: number } | null;
};

const clean = (a: string[]) => a.map((s) => s.trim()).filter(Boolean).slice(0, 30);
const safeUrl = (u: string) => /^(\/media\/[\w.\-]+|\/placeholder\/[\w.\-]+)$/.test(u);

export async function saveProduct(p: ProductPayload): Promise<{ ok: boolean; id?: number; error?: string }> {
  await requireAdmin();
  const title = p.title.trim();
  if (!title) return { ok: false, error: "Please give the product a title." };
  const cents = Math.round(parseFloat(p.price) * 100);
  if (!Number.isFinite(cents) || cents < 50) return { ok: false, error: "Please enter a price of at least 0.50." };
  if (p.cover && !safeUrl(p.cover)) return { ok: false, error: "Invalid cover image." };
  if ([...p.gallery, ...p.previews].some((u) => !safeUrl(u))) return { ok: false, error: "Invalid image reference." };

  if (p.status === "published") {
    if (p.isPlaceholder) return { ok: false, error: "Development placeholders can't be published. Replace the placeholder content, then untick “development placeholder”." };
    if (!p.cover) return { ok: false, error: "Upload a cover image before publishing." };
    if (!p.file) return { ok: false, error: "Upload the digital file before publishing — otherwise customers would have nothing to download." };
    if (!p.shortDescription.trim()) return { ok: false, error: "Add a short description before publishing." };
  }

  let categoryId = p.categoryId;
  if (p.newCategory.trim()) {
    const name = p.newCategory.trim();
    const slug = slugify(name) || "category";
    const [existing] = await db.select().from(categories).where(eq(categories.slug, slug)).limit(1);
    categoryId = existing ? existing.id : (await db.insert(categories).values({ name, slug }).returning())[0].id;
  }

  let slug = slugify(p.slug || title) || "product";
  const clash = await db
    .select({ id: products.id })
    .from(products)
    .where(p.id ? and(eq(products.slug, slug), ne(products.id, p.id)) : eq(products.slug, slug))
    .limit(1);
  if (clash.length) slug = `${slug}-${Math.random().toString(36).slice(2, 6)}`;

  const values = {
    slug,
    title,
    shortDescription: p.shortDescription.trim(),
    description: p.description.trim(),
    categoryId,
    tags: clean(p.tags),
    priceCents: cents,
    status: p.status,
    featured: p.featured,
    isPlaceholder: p.isPlaceholder,
    fileFormat: p.fileFormat.trim() || "PDF",
    pageCount: p.pageCount ? Math.max(1, parseInt(p.pageCount, 10) || 0) || null : null,
    language: p.language.trim() || "English",
    compatibility: p.compatibility.trim(),
    benefits: clean(p.benefits),
    learn: clean(p.learn),
    included: clean(p.included),
    audience: clean(p.audience),
    faq: p.faq.filter((f) => f.q.trim() && f.a.trim()).map((f) => ({ q: f.q.trim(), a: f.a.trim() })),
    filePath: p.file?.key ?? null,
    fileName: p.file?.name ?? null,
    fileSize: p.file?.size ?? null,
    updatedAt: new Date(),
  };

  let id = p.id;
  if (id) {
    const [prev] = await db.select({ publishedAt: products.publishedAt }).from(products).where(eq(products.id, id));
    await db
      .update(products)
      .set({ ...values, publishedAt: values.status === "published" ? (prev?.publishedAt ?? new Date()) : prev?.publishedAt ?? null })
      .where(eq(products.id, id));
  } else {
    const [row] = await db
      .insert(products)
      .values({ ...values, publishedAt: values.status === "published" ? new Date() : null })
      .returning({ id: products.id });
    id = row.id;
  }

  await db.delete(productImages).where(eq(productImages.productId, id));
  const imgs = [
    ...(p.cover ? [{ kind: "cover" as const, url: p.cover, alt: `${title} — cover` }] : []),
    ...p.gallery.map((url, n) => ({ kind: "gallery" as const, url, alt: `${title} — image ${n + 1}` })),
    ...p.previews.map((url, n) => ({ kind: "preview" as const, url, alt: `${title} — sample page ${n + 1}` })),
  ];
  if (imgs.length) await db.insert(productImages).values(imgs.map((i, n) => ({ ...i, productId: id!, sortOrder: n })));

  revalidatePath("/", "layout");
  return { ok: true, id };
}

export async function setProductStatus(fd: FormData) {
  await requireAdmin();
  const id = Number(fd.get("id"));
  const status = String(fd.get("status")) as "draft" | "published" | "archived";
  if (!["draft", "published", "archived"].includes(status)) return;
  const [p] = await db.select().from(products).where(eq(products.id, id));
  if (!p) return;
  if (status === "published" && (p.isPlaceholder || !p.filePath)) return; // never publish placeholders / products without a file
  await db.update(products).set({ status, updatedAt: new Date(), ...(status === "published" && !p.publishedAt ? { publishedAt: new Date() } : {}) }).where(eq(products.id, id));
  revalidatePath("/", "layout");
}

export async function toggleFeatured(fd: FormData) {
  await requireAdmin();
  const id = Number(fd.get("id"));
  const [p] = await db.select().from(products).where(eq(products.id, id));
  if (!p) return;
  await db.update(products).set({ featured: !p.featured }).where(eq(products.id, id));
  revalidatePath("/", "layout");
}

/* -------------------------------- Categories -------------------------------- */

export async function addCategory(fd: FormData) {
  await requireAdmin();
  const name = String(fd.get("name") || "").trim().slice(0, 60);
  if (!name) return;
  await db.insert(categories).values({ name, slug: slugify(name) || "category" }).onConflictDoNothing();
  revalidatePath("/admin/categories");
}

export async function deleteCategory(fd: FormData) {
  await requireAdmin();
  await db.delete(categories).where(eq(categories.id, Number(fd.get("id"))));
  revalidatePath("/", "layout");
}

/* --------------------------------- Discounts -------------------------------- */

export async function addDiscount(_p: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin();
  const code = String(fd.get("code") || "").trim().toUpperCase().replace(/[^A-Z0-9_-]/g, "");
  const type = String(fd.get("type")) === "fixed" ? "fixed" : "percent";
  const raw = parseFloat(String(fd.get("value") || ""));
  if (code.length < 3) return { error: "Codes need at least 3 letters or numbers." };
  if (!Number.isFinite(raw) || raw <= 0) return { error: "Enter a discount amount greater than zero." };
  const value = type === "percent" ? Math.round(raw) : Math.round(raw * 100);
  if (type === "percent" && value > 100) return { error: "A percentage can't be more than 100." };
  const maxUses = parseInt(String(fd.get("maxUses") || ""), 10);
  const exp = String(fd.get("expires") || "");
  const [dup] = await db.select().from(discountCodes).where(eq(discountCodes.code, code));
  if (dup) return { error: "That code already exists." };
  await db.insert(discountCodes).values({
    code,
    type,
    value,
    maxUses: Number.isFinite(maxUses) && maxUses > 0 ? maxUses : null,
    expiresAt: exp ? new Date(`${exp}T23:59:59`) : null,
  });
  revalidatePath("/admin/discounts");
  return { ok: true, message: `Code ${code} created.` };
}

export async function discountAction(fd: FormData) {
  await requireAdmin();
  const id = Number(fd.get("id"));
  if (fd.get("op") === "delete") await db.delete(discountCodes).where(eq(discountCodes.id, id));
  else {
    const [d] = await db.select().from(discountCodes).where(eq(discountCodes.id, id));
    if (d) await db.update(discountCodes).set({ active: !d.active }).where(eq(discountCodes.id, id));
  }
  revalidatePath("/admin/discounts");
}

/* ---------------------------- Reviews and messages --------------------------- */

export async function reviewAction(fd: FormData) {
  await requireAdmin();
  const id = Number(fd.get("id"));
  const op = String(fd.get("op"));
  if (op === "delete") await db.delete(reviews).where(eq(reviews.id, id));
  else await db.update(reviews).set({ status: op === "hide" ? "hidden" : "published" }).where(eq(reviews.id, id));
  revalidatePath("/", "layout");
}

export async function messageAction(fd: FormData) {
  await requireAdmin();
  const id = Number(fd.get("id"));
  if (fd.get("op") === "delete") await db.delete(contactMessages).where(eq(contactMessages.id, id));
  else await db.update(contactMessages).set({ status: fd.get("op") === "new" ? "new" : "handled" }).where(eq(contactMessages.id, id));
  revalidatePath("/admin/messages");
}

/* ----------------------------------- Orders ---------------------------------- */

export async function resendOrderEmail(fd: FormData) {
  await requireAdmin();
  const id = String(fd.get("id"));
  const [o] = await db.select().from(orders).where(eq(orders.id, id));
  if (!o || o.status !== "paid") return;
  await sendOrderEmail(id);
  redirect(`/admin/orders/${id}?notice=resent`);
}

export async function refundOrder(fd: FormData) {
  await requireAdmin();
  const id = String(fd.get("id"));
  const [o] = await db.select().from(orders).where(eq(orders.id, id));
  if (!o || o.status !== "paid") redirect(`/admin/orders/${id}?notice=norefund`);
  if (o.provider === "stripe") {
    if (!stripeConfigured() || !o.stripePaymentIntentId) redirect(`/admin/orders/${id}?notice=norefund`);
    try {
      await createRefund(o.stripePaymentIntentId);
    } catch (e) {
      console.error("refund failed", e);
      redirect(`/admin/orders/${id}?notice=refundfailed`);
    }
  }
  await db.update(orders).set({ status: "refunded", refundedAt: new Date() }).where(eq(orders.id, id));
  redirect(`/admin/orders/${id}?notice=refunded`);
}

/* ---------------------------------- Content ---------------------------------- */

const lines = (s: FormDataEntryValue | null) => String(s || "").split("\n").map((l) => l.trim()).filter(Boolean);

export async function saveContent(_p: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin();
  const g = (k: string) => String(fd.get(k) || "").trim();
  let faq: FaqItem[] = [];
  try {
    faq = (JSON.parse(g("faq")) as FaqItem[]).filter((f) => f.q?.trim() && f.a?.trim()).map((f) => ({ q: f.q.trim(), a: f.a.trim() }));
  } catch {}
  const social = lines(fd.get("social"))
    .map((l) => {
      const [label, ...rest] = l.split("|");
      return { label: label.trim(), url: rest.join("|").trim() };
    })
    .filter((s) => s.label && /^https?:\/\//.test(s.url));
  const designPrinciples = lines(fd.get("designPrinciples"))
    .map((l) => {
      const [title, ...rest] = l.split("|");
      return { title: title.trim(), text: rest.join("|").trim() };
    })
    .filter((d) => d.title);
  const currency = g("currency").toUpperCase();
  if (!/^[A-Z]{3}$/.test(currency)) return { error: "Currency must be a 3-letter code such as GBP, USD or EUR." };
  const contactEmail = g("contactEmail");
  if (contactEmail && !isEmail(contactEmail)) return { error: "The contact email address doesn't look right." };

  const patch: Partial<Settings> = {
    currency,
    brandDescription: g("brandDescription"),
    heroHeadline: g("heroHeadline"),
    heroText: g("heroText"),
    heroCta: g("heroCta"),
    aboutHeading: g("aboutHeading"),
    aboutBody: g("aboutBody"),
    aboutPhilosophy: g("aboutPhilosophy"),
    aboutQuality: g("aboutQuality"),
    designPrinciples,
    faq,
    contactEmail,
    contactNote: g("contactNote"),
    social,
    policies: { privacy: g("policy_privacy"), terms: g("policy_terms"), refund: g("policy_refund"), licence: g("policy_licence") },
  };
  await saveSettings(patch);
  revalidatePath("/", "layout");
  return { ok: true, message: "Saved. Your changes are live." };
}
