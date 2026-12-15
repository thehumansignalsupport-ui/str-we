import { Readable } from "node:stream";
import { eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { orderItems, orders, products } from "@/db/schema";
import { fs, PRIVATE_DIR, resolveInside, statFile } from "@/lib/storage";
import { ipFromRequest, rateLimit, verifyDownloadToken } from "@/lib/security";

export const dynamic = "force-dynamic";

const fail = (status: number, msg: string) =>
  new Response(msg, { status, headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });

export async function GET(req: Request) {
  if (!rateLimit(`dl:${ipFromRequest(req)}`, 60, 10 * 60_000)) return fail(429, "Too many download requests. Please wait a few minutes.");
  const token = new URL(req.url).searchParams.get("token") || "";
  const v = verifyDownloadToken(token);
  if (v === "expired") {
    // Friendly recovery path for expired links.
    return Response.redirect(new URL("/orders?expired=1", req.url), 302);
  }
  if (!v) return fail(403, "This download link is not valid.");

  // Server-side purchase verification on every request.
  const [row] = await db
    .select({ title: orderItems.title, status: orders.status, filePath: products.filePath, fileName: products.fileName })
    .from(orderItems)
    .innerJoin(orders, eq(orders.id, orderItems.orderId))
    .innerJoin(products, eq(products.id, orderItems.productId))
    .where(eq(orderItems.id, v.orderItemId))
    .limit(1);
  if (!row || row.status !== "paid") return fail(403, "This purchase is not available for download.");
  if (!row.filePath) return fail(404, "The file for this product is not available. Please contact us.");

  const full = resolveInside(PRIVATE_DIR, row.filePath);
  const stat = full ? await statFile(full) : null;
  if (!full || !stat) return fail(404, "The file could not be found. Please contact us with your order number.");

  // Range support so interrupted downloads can resume.
  const range = req.headers.get("range");
  let start = 0;
  let end = stat.size - 1;
  let status = 200;
  if (range) {
    const m = /^bytes=(\d*)-(\d*)$/.exec(range);
    if (m) {
      if (m[1]) start = parseInt(m[1], 10);
      if (m[2]) end = Math.min(parseInt(m[2], 10), stat.size - 1);
      if (!m[1] && m[2]) {
        start = Math.max(0, stat.size - parseInt(m[2], 10));
        end = stat.size - 1;
      }
      if (start > end || start >= stat.size) return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${stat.size}` } });
      status = 206;
    }
  }
  if (start === 0) await db.update(orderItems).set({ downloadCount: sql`${orderItems.downloadCount} + 1` }).where(eq(orderItems.id, v.orderItemId));

  const name = (row.fileName || `${row.title}.pdf`).replace(/[^\w.\- ]+/g, "_");
  const stream = Readable.toWeb(fs.createReadStream(full, { start, end })) as ReadableStream;
  const ext = name.split(".").pop()?.toLowerCase();
  const type = ext === "pdf" ? "application/pdf" : ext === "epub" ? "application/epub+zip" : "application/octet-stream";
  return new Response(stream, {
    status,
    headers: {
      "Content-Type": type,
      "Content-Length": String(end - start + 1),
      "Accept-Ranges": "bytes",
      ...(status === 206 ? { "Content-Range": `bytes ${start}-${end}/${stat.size}` } : {}),
      "Content-Disposition": `attachment; filename="${name}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
