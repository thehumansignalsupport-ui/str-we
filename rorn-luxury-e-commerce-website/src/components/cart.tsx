"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { formatPrice } from "@/lib/format";

export type CartItem = { id: number; slug: string; title: string; priceCents: number; image: string | null };

type Ctx = {
  items: CartItem[];
  count: number;
  subtotal: number;
  currency: string;
  open: boolean;
  setOpen: (v: boolean) => void;
  add: (i: CartItem) => "added" | "duplicate";
  remove: (id: number) => void;
  clear: () => void;
  has: (id: number) => boolean;
  code: string;
  setCode: (c: string) => void;
  ready: boolean;
};

const CartCtx = createContext<Ctx | null>(null);
const KEY = "rorn.bag.v1";
const CODE_KEY = "rorn.code.v1";

export function useCart() {
  const c = useContext(CartCtx);
  if (!c) throw new Error("useCart outside provider");
  return c;
}

export function CartProvider({ children, currency }: { children: ReactNode; currency: string }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [open, setOpen] = useState(false);
  const [code, setCodeState] = useState("");
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      const raw = JSON.parse(localStorage.getItem(KEY) || "[]");
      if (Array.isArray(raw)) setItems(raw.filter((i) => i && typeof i.id === "number"));
      setCodeState(localStorage.getItem(CODE_KEY) || "");
    } catch {}
    setReady(true);
  }, []);

  const persist = (next: CartItem[]) => {
    setItems(next);
    try {
      localStorage.setItem(KEY, JSON.stringify(next));
    } catch {}
  };

  const value = useMemo<Ctx>(
    () => ({
      items,
      count: items.length,
      subtotal: items.reduce((s, i) => s + i.priceCents, 0),
      currency,
      open,
      setOpen,
      ready,
      code,
      setCode: (c: string) => {
        setCodeState(c);
        try {
          localStorage.setItem(CODE_KEY, c);
        } catch {}
      },
      has: (id) => items.some((i) => i.id === id),
      add: (i) => {
        if (items.some((x) => x.id === i.id)) return "duplicate";
        persist([...items, i]);
        return "added";
      },
      remove: (id) => persist(items.filter((i) => i.id !== id)),
      clear: () => persist([]),
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [items, open, code, ready, currency],
  );

  return (
    <CartCtx.Provider value={value}>
      {children}
      <CartDrawer />
    </CartCtx.Provider>
  );
}

export function CartDrawer() {
  const { items, subtotal, currency, open, setOpen, remove, code, setCode } = useCart();
  const router = useRouter();
  const panel = useRef<HTMLDivElement>(null);
  const [draft, setDraft] = useState(code);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [discount, setDiscount] = useState(0);
  const [checking, setChecking] = useState(false);

  useEffect(() => setDraft(code), [code]);

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
      if (e.key === "Tab" && panel.current) {
        const f = panel.current.querySelectorAll<HTMLElement>("a[href],button:not([disabled]),input");
        if (!f.length) return;
        const first = f[0];
        const last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener("keydown", onKey);
    panel.current?.querySelector<HTMLElement>("button")?.focus();
    return () => {
      document.body.style.overflow = prev;
      document.removeEventListener("keydown", onKey);
    };
  }, [open, setOpen]);

  // Re-validate saved code whenever the drawer opens or items change.
  useEffect(() => {
    if (!open || !code || items.length === 0) {
      setDiscount(0);
      return;
    }
    let cancelled = false;
    fetch("/api/discount", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ productIds: items.map((i) => i.id), code }),
    })
      .then((r) => r.json())
      .then((d) => {
        if (cancelled) return;
        setDiscount(d.discountCents || 0);
        if (d.error || d.codeMessage) setMsg({ ok: false, text: d.error || d.codeMessage });
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [open, code, items]);

  async function apply(e: React.FormEvent) {
    e.preventDefault();
    if (!draft.trim()) {
      setCode("");
      setMsg(null);
      return;
    }
    setChecking(true);
    setMsg(null);
    try {
      const r = await fetch("/api/discount", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productIds: items.map((i) => i.id), code: draft }),
      });
      const d = await r.json();
      if (d.error) setMsg({ ok: false, text: d.error });
      else if (d.codeMessage) setMsg({ ok: false, text: d.codeMessage });
      else {
        setCode(draft.trim().toUpperCase());
        setDiscount(d.discountCents);
        setMsg({ ok: true, text: `Code applied — you save ${formatPrice(d.discountCents, currency)}.` });
      }
    } catch {
      setMsg({ ok: false, text: "Couldn't check that code. Please try again." });
    }
    setChecking(false);
  }

  return (
    <div className={open ? "fixed inset-0 z-[80]" : "pointer-events-none fixed inset-0 z-[80]"} aria-hidden={!open}>
      <div
        className={`scrim absolute inset-0 bg-ink/40 ${open ? "opacity-100" : "opacity-0"}`}
        onClick={() => setOpen(false)}
      />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-label="Shopping bag"
        className={`drawer absolute right-0 top-0 flex h-full w-full max-w-md flex-col bg-ivory ${open ? "translate-x-0" : "translate-x-full"}`}
        {...(!open ? { inert: true } : {})}
      >
        <div className="flex items-center justify-between border-b border-line px-6 py-5">
          <h2 className="serif text-2xl">Your bag</h2>
          <button onClick={() => setOpen(false)} aria-label="Close bag" className="-mr-2 p-2 text-muted hover:text-ink">
            <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.2"><path d="M4 4l12 12M16 4L4 16" /></svg>
          </button>
        </div>

        {items.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center px-8 text-center">
            <p className="serif text-3xl">Your bag is empty</p>
            <p className="mt-3 text-sm text-muted">When you find something you like, it will wait for you here.</p>
            <Link href="/shop" onClick={() => setOpen(false)} className="btn btn-secondary mt-8">
              Browse the shop
            </Link>
          </div>
        ) : (
          <>
            <ul className="flex-1 divide-y divide-line overflow-y-auto px-6">
              {items.map((i) => (
                <li key={i.id} className="flex gap-4 py-5">
                  <Link href={`/shop/${i.slug}`} onClick={() => setOpen(false)} className="block h-24 w-[4.5rem] shrink-0 bg-cream">
                    {i.image && /* eslint-disable-next-line @next/next/no-img-element */ <img src={i.image} alt="" className="h-full w-full object-cover" />}
                  </Link>
                  <div className="flex min-w-0 flex-1 flex-col">
                    <Link href={`/shop/${i.slug}`} onClick={() => setOpen(false)} className="serif text-xl leading-tight hover:text-accent">
                      {i.title}
                    </Link>
                    <p className="mt-1 text-xs text-muted">Digital download</p>
                    <div className="mt-auto flex items-center justify-between pt-2">
                      <span className="text-sm">{formatPrice(i.priceCents, currency)}</span>
                      <button onClick={() => remove(i.id)} className="text-xs text-muted underline-offset-4 hover:text-ink hover:underline" aria-label={`Remove ${i.title}`}>
                        Remove
                      </button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>

            <div className="border-t border-line px-6 py-5">
              <form onSubmit={apply} className="flex gap-2">
                <label htmlFor="bag-code" className="sr-only">Discount code</label>
                <input id="bag-code" className="field !min-h-11 !py-2 uppercase" placeholder="Discount code" value={draft} onChange={(e) => setDraft(e.target.value)} autoComplete="off" />
                <button className="btn btn-secondary btn-sm" disabled={checking}>{checking ? "…" : "Apply"}</button>
              </form>
              {msg && <p role="status" className={`mt-2 text-xs ${msg.ok ? "text-accent" : "text-[#8a3b2e]"}`}>{msg.text}</p>}

              <dl className="mt-5 space-y-1 text-sm">
                {discount > 0 && (
                  <div className="flex justify-between text-accent"><dt>Discount</dt><dd>−{formatPrice(discount, currency)}</dd></div>
                )}
                <div className="flex justify-between text-base"><dt>Subtotal</dt><dd className="font-medium">{formatPrice(subtotal - discount, currency)}</dd></div>
              </dl>
              <p className="mt-1 text-xs text-muted">Taxes, where applicable, are shown before you pay. No shipping — digital delivery.</p>

              <button
                className="btn btn-primary mt-5 w-full"
                onClick={() => {
                  setOpen(false);
                  router.push("/checkout");
                }}
              >
                Checkout
              </button>
              <button className="btn btn-secondary mt-3 w-full" onClick={() => setOpen(false)}>Continue shopping</button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

export function AddToBag({
  item,
  className = "btn btn-secondary",
  label = "Add to Bag",
}: {
  item: CartItem;
  className?: string;
  label?: string;
}) {
  const { add, has, setOpen } = useCart();
  const inBag = has(item.id);
  return (
    <button
      className={className}
      onClick={() => {
        if (inBag) return setOpen(true);
        add(item);
        setOpen(true);
      }}
    >
      {inBag ? "In your bag — View" : label}
    </button>
  );
}

export function BuyNow({ item, className = "btn btn-primary" }: { item: CartItem; className?: string }) {
  const { add, has } = useCart();
  const router = useRouter();
  return (
    <button
      className={className}
      onClick={() => {
        if (!has(item.id)) add(item);
        // wait a tick so localStorage is written before the checkout page reads it
        setTimeout(() => router.push("/checkout"), 30);
      }}
    >
      Buy Now
    </button>
  );
}
