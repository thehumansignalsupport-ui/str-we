import type { ReactNode } from "react";
import { CartProvider } from "@/components/cart";
import { Header } from "@/components/header";
import { Footer } from "@/components/footer";
import { getSettings } from "@/lib/settings";

export default async function SiteLayout({ children }: { children: ReactNode }) {
  const settings = await getSettings();
  return (
    <CartProvider currency={settings.currency}>
      <Header />
      <main id="main" className="page-enter min-h-[60vh]">{children}</main>
      <Footer settings={settings} />
    </CartProvider>
  );
}
