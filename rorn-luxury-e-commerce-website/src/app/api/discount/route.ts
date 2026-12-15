import { quoteCart } from "@/lib/orders";
import { ipFromRequest, rateLimit } from "@/lib/security";

export async function POST(req: Request) {
  if (!rateLimit(`discount:${ipFromRequest(req)}`, 40, 60_000)) {
    return Response.json({ error: "Too many requests. Please wait a moment." }, { status: 429 });
  }
  const body = (await req.json().catch(() => null)) as { productIds?: number[]; code?: string } | null;
  if (!body || !Array.isArray(body.productIds)) return Response.json({ error: "Invalid request." }, { status: 400 });
  const q = await quoteCart(body.productIds.map(Number), String(body.code || "").slice(0, 40));
  if (!q.ok) return Response.json({ error: q.error });
  return Response.json({
    subtotalCents: q.subtotalCents,
    discountCents: q.discountCents,
    totalCents: q.totalCents,
    codeMessage: q.codeMessage,
    currency: q.currency,
  });
}
