import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Minimal Stripe REST client (no SDK = fewer dependencies, edge-friendly).
 * Docs: https://docs.stripe.com/api  |  Checkout: https://docs.stripe.com/payments/checkout
 */
const API = "https://api.stripe.com/v1";

export const stripeConfigured = () => !!process.env.STRIPE_SECRET_KEY;
export const stripeMode = () =>
  !process.env.STRIPE_SECRET_KEY ? "none" : process.env.STRIPE_SECRET_KEY.startsWith("sk_live") ? "live" : "test";

/** The simulator can only run when explicitly enabled AND Stripe is not configured. */
export const simulatorEnabled = () => process.env.ENABLE_PAYMENT_SIMULATOR === "true" && !stripeConfigured();

function encode(obj: unknown, prefix = "", out: [string, string][] = []): [string, string][] {
  if (obj === undefined || obj === null) return out;
  if (Array.isArray(obj)) obj.forEach((v, i) => encode(v, `${prefix}[${i}]`, out));
  else if (typeof obj === "object") for (const [k, v] of Object.entries(obj)) encode(v, prefix ? `${prefix}[${k}]` : k, out);
  else out.push([prefix, String(obj)]);
  return out;
}

async function call<T>(method: "GET" | "POST", path: string, params?: unknown, idempotencyKey?: string): Promise<T> {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new Error("Stripe is not configured");
  const body = params ? new URLSearchParams(encode(params)).toString() : undefined;
  const res = await fetch(`${API}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${key}`,
      ...(body ? { "Content-Type": "application/x-www-form-urlencoded" } : {}),
      ...(idempotencyKey ? { "Idempotency-Key": idempotencyKey } : {}),
    },
    body,
  });
  const json = (await res.json()) as T & { error?: { message?: string } };
  if (!res.ok) throw new Error(json.error?.message || `Stripe error ${res.status}`);
  return json;
}

export type StripeSession = {
  id: string;
  url: string | null;
  payment_status: "paid" | "unpaid" | "no_payment_required";
  status: string;
  payment_intent: string | null;
  amount_total: number | null;
  total_details?: { amount_tax?: number };
  metadata?: Record<string, string>;
};

export const createCheckoutSession = (params: unknown, idem: string) =>
  call<StripeSession>("POST", "/checkout/sessions", params, idem);
export const retrieveCheckoutSession = (id: string) => call<StripeSession>("GET", `/checkout/sessions/${encodeURIComponent(id)}`);
export const createCoupon = (params: unknown) => call<{ id: string }>("POST", "/coupons", params);
export const createRefund = (paymentIntent: string) =>
  call<{ id: string; status: string }>("POST", "/refunds", { payment_intent: paymentIntent }, `refund_${paymentIntent}`);

/** Verifies the `Stripe-Signature` header (HMAC-SHA256 with 5 minute tolerance). */
export function verifyStripeSignature(rawBody: string, header: string | null, secret: string, toleranceSec = 300): boolean {
  if (!header) return false;
  const parts = Object.fromEntries(
    header.split(",").map((p) => {
      const i = p.indexOf("=");
      return [p.slice(0, i), p.slice(i + 1)];
    }),
  );
  const timestamp = parts["t"];
  const sigs = header
    .split(",")
    .filter((p) => p.startsWith("v1="))
    .map((p) => p.slice(3));
  if (!timestamp || sigs.length === 0) return false;
  if (Math.abs(Date.now() / 1000 - Number(timestamp)) > toleranceSec) return false;
  const expected = createHmac("sha256", secret).update(`${timestamp}.${rawBody}`).digest("hex");
  const eb = Buffer.from(expected);
  return sigs.some((s) => {
    const sb = Buffer.from(s);
    return sb.length === eb.length && timingSafeEqual(sb, eb);
  });
}
