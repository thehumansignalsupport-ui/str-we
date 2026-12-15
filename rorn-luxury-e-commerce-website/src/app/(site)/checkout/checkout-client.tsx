"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { useCart } from "@/components/cart";
import { formatPrice } from "@/lib/format";

type Totals = { subtotalCents: number; discountCents: number; totalCents: number; codeMessage?: string };

export function CheckoutClient({ mode }: { mode: "stripe-test" | "stripe-live" | "simulator" | "unavailable" }) {
  const { items, ready, currency, code, setCode, remove } = useCart();
  const sp = useSearchParams();
  const [email, setEmail] = useState("");
  const [totals, setTotals] = useState<Totals | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [draft, setDraft] = useState(code);
  const [codeMsg, setCodeMsg] = useState<string | null>(null);

  useEffect(() => setDraft(code), [code]);

  useEffect(() => {
    if (!ready || items.length === 0) return;
    let off = false;
    fetch("/api/discount", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ productIds: items.map((i) => i.id), code }),
    })
      .then((r) => r.json())
      .then((d) => {
        if (off) return;
        if (d.error) {
          setError(d.error);
          setTotals(null);
        } else {
          setTotals(d);
          setCodeMsg(d.codeMessage ?? null);
        }
      })
      .catch(() => setError("We couldn't load your totals. Please refresh."));
    return () => {
      off = true;
    };
  }, [ready, items, code]);

  async function pay(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const r = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, productIds: items.map((i) => i.id), code }),
      });
      const d = await r.json();
      if (!r.ok || !d.url) {
        setError(d.error || "Something went wrong. Please try again.");
        setBusy(false);
        return;
      }
      window.location.href = d.url;
    } catch {
      setError("Network problem — please check your connection and try again.");
      setBusy(false);
    }
  }

  if (!ready) return <div className="py-24 text-center text-muted">Loading your bag…</div>;

  if (items.length === 0) {
    return (
      <div className="border-y border-line py-24 text-center">
        <p className="serif text-4xl">Your bag is empty</p>
        <p className="mx-auto mt-3 max-w-sm text-muted">Add a product to your bag to check out.</p>
        <Link href="/shop" className="btn btn-primary mt-8">Browse the shop</Link>
      </div>
    );
  }

  const total = totals?.totalCents ?? items.reduce((s, i) => s + i.priceCents, 0);

  return (
    <div className="grid gap-12 md:grid-cols-12 md:gap-16">
      <form onSubmit={pay} className="md:col-span-6" noValidate>
        {sp.get("cancelled") && (
          <p role="status" className="mb-8 border border-line bg-cream/60 p-4 text-sm">Your payment was not completed and you have not been charged. Your bag is saved — you can try again whenever you are ready.</p>
        )}
        {sp.get("failed") && (
          <p role="alert" className="mb-8 border border-[#8a3b2e]/40 bg-[#8a3b2e]/5 p-4 text-sm text-[#8a3b2e]">The payment didn&apos;t go through and you have not been charged. Please try again or use a different payment method.</p>
        )}
        <h2 className="serif text-3xl">Where should we send it?</h2>
        <p className="mt-2 text-sm text-muted">No account needed. Your download link and receipt are sent to this email, and it is how you recover your purchase later.</p>
        <div className="mt-6">
          <label htmlFor="email" className="label">Email address</label>
          <input id="email" type="email" required autoComplete="email" className="field" value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>

        {error && <p role="alert" className="mt-6 border border-[#8a3b2e]/40 bg-[#8a3b2e]/5 p-4 text-sm text-[#8a3b2e]">{error}</p>}

        {mode === "unavailable" ? (
          <p className="mt-8 border border-line bg-cream p-4 text-sm">Online payments are not switched on yet, so checkout is unavailable. Please check back soon.</p>
        ) : (
          <button className="btn btn-primary mt-8 w-full" disabled={busy || !email}>
            {busy ? "Preparing secure checkout…" : `Continue to secure payment · ${formatPrice(total, currency)}`}
          </button>
        )}
        <ul className="mt-6 space-y-1.5 text-xs text-muted">
          {mode === "simulator" ? (
            <li className="text-[#8a3b2e]">Development mode: payments are simulated. No real payment is taken.</li>
          ) : (
            <>
              <li>You will pay on Stripe&apos;s secure hosted page{mode === "stripe-test" ? " (test mode — no real charges)" : ""}. Rorn never sees or stores your card details.</li>
              <li>Available payment methods, and any applicable tax, are shown on the next page before you pay.</li>
            </>
          )}
          <li>By continuing you agree to the <Link href="/policies/terms" className="link-quiet">Terms</Link> and <Link href="/policies/refund" className="link-quiet">Refund Policy</Link>.</li>
        </ul>
      </form>

      <aside className="md:col-span-5 md:col-start-8" aria-label="Order summary">
        <div className="border border-line bg-cream/50 p-6 md:p-8">
          <h2 className="serif text-3xl">Order summary</h2>
          <ul className="mt-5 divide-y divide-line">
            {items.map((i) => (
              <li key={i.id} className="flex gap-4 py-4">
                <div className="h-20 w-14 shrink-0 bg-cream">
                  {i.image && /* eslint-disable-next-line @next/next/no-img-element */ <img src={i.image} alt="" className="h-full w-full object-cover" />}
                </div>
                <div className="flex-1">
                  <p className="serif text-xl leading-tight">{i.title}</p>
                  <p className="text-xs text-muted">Digital download</p>
                  <button type="button" onClick={() => remove(i.id)} className="mt-1 text-xs text-muted underline-offset-4 hover:text-ink hover:underline">Remove</button>
                </div>
                <p className="text-sm">{formatPrice(i.priceCents, currency)}</p>
              </li>
            ))}
          </ul>
          <form
            className="mt-2 flex gap-2 border-t border-line pt-5"
            onSubmit={(e) => {
              e.preventDefault();
              setCode(draft.trim().toUpperCase());
            }}
          >
            <label htmlFor="dc" className="sr-only">Discount code</label>
            <input id="dc" className="field !min-h-11 uppercase" placeholder="Discount code" value={draft} onChange={(e) => setDraft(e.target.value)} />
            <button className="btn btn-secondary btn-sm">Apply</button>
          </form>
          {codeMsg && <p role="status" className="mt-2 text-xs text-[#8a3b2e]">{codeMsg}</p>}
          <dl className="mt-6 space-y-2 border-t border-line pt-5 text-sm">
            <div className="flex justify-between"><dt className="text-muted">Subtotal</dt><dd>{formatPrice(totals?.subtotalCents ?? total, currency)}</dd></div>
            {!!totals?.discountCents && <div className="flex justify-between text-accent"><dt>Discount ({code})</dt><dd>−{formatPrice(totals.discountCents, currency)}</dd></div>}
            <div className="flex justify-between"><dt className="text-muted">Delivery</dt><dd>Free · digital</dd></div>
            <div className="flex justify-between border-t border-line pt-3 text-lg"><dt>Total</dt><dd className="font-medium">{formatPrice(total, currency)}</dd></div>
          </dl>
          <p className="mt-2 text-xs text-muted">Prices in {currency}. Any applicable tax is calculated by our payment provider and shown before you pay.</p>
        </div>
      </aside>
    </div>
  );
}
