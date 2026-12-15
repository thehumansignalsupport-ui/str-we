"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useCart } from "@/components/cart";

export function ClearBag() {
  const { clear, ready } = useCart();
  useEffect(() => {
    if (ready) clear();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready]);
  return null;
}

export function PrintButton() {
  return <button onClick={() => window.print()} className="link-quiet print:hidden">Print receipt</button>;
}

/** While payment confirmation is pending, re-check on the server a few times. */
export function AutoRefresh() {
  const router = useRouter();
  useEffect(() => {
    let n = 0;
    const id = setInterval(() => {
      n += 1;
      router.refresh();
      if (n >= 12) clearInterval(id);
    }, 4000);
    return () => clearInterval(id);
  }, [router]);
  return null;
}
