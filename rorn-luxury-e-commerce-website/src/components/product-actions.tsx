"use client";

import { useEffect, useState } from "react";
import { AddToBag, BuyNow, type CartItem } from "@/components/cart";
import { PreviewButton } from "@/components/media";
import { formatPrice } from "@/lib/format";

export function PurchaseButtons({ item, hasPreview, disabled }: { item: CartItem; hasPreview: boolean; disabled?: boolean }) {
  if (disabled) {
    return <p className="border border-line bg-cream p-4 text-sm text-muted">This product is not published, so it cannot be purchased. You are viewing an admin-only preview.</p>;
  }
  return (
    <div id="buy-box" className="flex flex-col gap-3">
      <BuyNow item={item} className="btn btn-primary w-full" />
      <AddToBag item={item} className="btn btn-secondary w-full" />
      {hasPreview && <PreviewButton className="btn border-transparent px-0 text-muted hover:text-ink" />}
    </div>
  );
}

export function StickyBuy({ item, currency }: { item: CartItem; currency: string }) {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const el = document.getElementById("buy-box");
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setShow(!e.isIntersecting && e.boundingClientRect.top < 0), { threshold: 0 });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <div
      aria-hidden={!show}
      className={`fixed inset-x-0 bottom-0 z-40 border-t border-line bg-ivory/95 px-4 py-3 transition-transform duration-300 md:hidden ${show ? "translate-y-0" : "translate-y-full"}`}
      {...(!show ? { inert: true } : {})}
    >
      <div className="flex items-center gap-4">
        <div className="min-w-0 flex-1">
          <p className="serif truncate text-lg leading-tight">{item.title}</p>
          <p className="text-sm text-muted">{formatPrice(item.priceCents, currency)}</p>
        </div>
        <BuyNow item={item} className="btn btn-primary btn-sm shrink-0" />
      </div>
    </div>
  );
}
