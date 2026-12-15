import { createHmac, timingSafeEqual } from "node:crypto";
import { headers } from "next/headers";

/* ---------- Rate limiting (in-memory, per server instance) ---------- */
// Good enough for a single small instance. On serverless / multiple instances,
// swap for a shared store (Cloudflare KV / Upstash). See README.
const buckets = new Map<string, { count: number; reset: number }>();

export function rateLimit(key: string, limit: number, windowMs: number): boolean {
  const now = Date.now();
  const b = buckets.get(key);
  if (!b || b.reset < now) {
    buckets.set(key, { count: 1, reset: now + windowMs });
    if (buckets.size > 5000) {
      for (const [k, v] of buckets) if (v.reset < now) buckets.delete(k);
    }
    return true;
  }
  b.count += 1;
  return b.count <= limit;
}

export async function clientIp(): Promise<string> {
  const h = await headers();
  return (h.get("x-forwarded-for")?.split(",")[0] || h.get("cf-connecting-ip") || h.get("x-real-ip") || "unknown").trim();
}

export function ipFromRequest(req: Request): string {
  return (req.headers.get("x-forwarded-for")?.split(",")[0] || req.headers.get("cf-connecting-ip") || "unknown").trim();
}

/* ---------- Signed, expiring download tokens ---------- */
function secret() {
  const s = process.env.DOWNLOAD_SIGNING_SECRET;
  if (!s || s.length < 16) throw new Error("DOWNLOAD_SIGNING_SECRET is not configured");
  return s;
}

export function signDownloadToken(orderItemId: number, ttlSeconds = 3600): string {
  const exp = Math.floor(Date.now() / 1000) + ttlSeconds;
  const payload = `${orderItemId}.${exp}`;
  const sig = createHmac("sha256", secret()).update(payload).digest("base64url");
  return `${payload}.${sig}`;
}

export function verifyDownloadToken(token: string): { orderItemId: number } | "expired" | null {
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const [id, exp, sig] = parts;
  const expected = createHmac("sha256", secret()).update(`${id}.${exp}`).digest("base64url");
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  if (Number(exp) < Math.floor(Date.now() / 1000)) return "expired";
  const orderItemId = Number(id);
  return Number.isInteger(orderItemId) ? { orderItemId } : null;
}

export function safeEqual(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}
