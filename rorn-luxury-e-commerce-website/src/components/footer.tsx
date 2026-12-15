import Link from "next/link";
import { Wordmark } from "@/components/header";
import type { Settings } from "@/lib/settings";

export function Footer({ settings }: { settings: Settings }) {
  const col = "space-y-3 text-sm";
  const a = "text-muted transition-colors hover:text-ink";
  return (
    <footer className="mt-32 border-t border-line bg-cream/60">
      <div className="wrap grid gap-14 py-16 md:grid-cols-[1.4fr_1fr_1fr_1fr] md:py-20">
        <div>
          <Wordmark className="text-4xl" />
          <p className="mt-5 max-w-xs text-sm text-muted">{settings.brandDescription}</p>
          {settings.social.length > 0 && (
            <ul className="mt-6 flex flex-wrap gap-x-5 gap-y-2 text-sm">
              {settings.social.map((s) => (
                <li key={s.url}>
                  <a href={s.url} target="_blank" rel="noopener noreferrer me" className="link-quiet">{s.label}</a>
                </li>
              ))}
            </ul>
          )}
        </div>
        <nav aria-label="Explore">
          <p className="eyebrow mb-5">Explore</p>
          <ul className={col}>
            <li><Link className={a} href="/shop">Shop</Link></li>
            <li><Link className={a} href="/about">About</Link></li>
            <li><Link className={a} href="/contact">Contact</Link></li>
            <li><Link className={a} href="/faq">FAQ</Link></li>
            <li><Link className={a} href="/orders">My purchases</Link></li>
          </ul>
        </nav>
        <nav aria-label="Policies" className="md:col-span-2 md:grid md:grid-cols-2">
          <div>
            <p className="eyebrow mb-5">Policies</p>
            <ul className={col}>
              <li><Link className={a} href="/policies/privacy">Privacy Policy</Link></li>
              <li><Link className={a} href="/policies/terms">Terms and Conditions</Link></li>
              <li><Link className={a} href="/policies/refund">Refund Policy</Link></li>
              <li><Link className={a} href="/policies/licence">Digital Product Licence</Link></li>
            </ul>
          </div>
          <div className="mt-10 md:mt-0">
            <p className="eyebrow mb-5">Secure checkout</p>
            <p className="text-sm text-muted">
              Payments are processed by Stripe. Rorn never sees or stores your card details.
            </p>
          </div>
        </nav>
      </div>
      <div className="border-t border-line">
        <div className="wrap flex flex-col gap-2 py-6 text-xs text-muted md:flex-row md:justify-between">
          <p>© {new Date().getFullYear()} Rorn. All rights reserved.</p>
          <p>Digital products only. Nothing is shipped.</p>
        </div>
      </div>
    </footer>
  );
}
