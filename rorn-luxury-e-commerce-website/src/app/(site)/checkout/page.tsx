import { Suspense } from "react";
import { simulatorEnabled, stripeMode } from "@/lib/stripe";
import { CheckoutClient } from "./checkout-client";

export const metadata = { title: "Checkout", robots: { index: false } };

export default function CheckoutPage() {
  const m = stripeMode();
  const mode = m === "live" ? "stripe-live" : m === "test" ? "stripe-test" : simulatorEnabled() ? "simulator" : "unavailable";
  return (
    <div className="wrap pt-12 md:pt-20">
      <h1 className="display mb-12 text-6xl md:text-7xl">Checkout</h1>
      <Suspense>
        <CheckoutClient mode={mode} />
      </Suspense>
    </div>
  );
}
