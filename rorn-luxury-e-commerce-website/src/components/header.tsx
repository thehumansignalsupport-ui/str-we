"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useCart } from "@/components/cart";

const NAV = [
  { href: "/", label: "Home" },
  { href: "/shop", label: "Shop" },
  { href: "/about", label: "About" },
  { href: "/faq", label: "FAQ" },
];

export function Wordmark({ className = "text-[1.9rem]" }: { className?: string }) {
  return <span className={`wordmark ${className}`}>Rorn</span>;
}

const Icon = {
  search: (
    <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.2"><circle cx="9" cy="9" r="6" /><path d="M13.5 13.5L18 18" /></svg>
  ),
  bag: (
    <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.2"><path d="M3.5 6.5h13l-1 11h-11z" /><path d="M7 6.5V5a3 3 0 016 0v1.5" /></svg>
  ),
  user: (
    <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.2"><circle cx="10" cy="6.5" r="3.3" /><path d="M3.5 17.5c.6-3.3 3.1-5 6.5-5s5.9 1.7 6.5 5" /></svg>
  ),
};

export function Header() {
  const pathname = usePathname();
  const router = useRouter();
  const { count, setOpen } = useCart();
  const [menu, setMenu] = useState(false);
  const [search, setSearch] = useState(false);
  const [q, setQ] = useState("");
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setMenu(false);
    setSearch(false);
  }, [pathname]);

  useEffect(() => {
    if (search) input.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setSearch(false);
        setMenu(false);
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [search]);

  const iconBtn = "relative flex h-11 w-11 items-center justify-center text-ink transition-colors hover:text-accent";

  return (
    <header className="sticky top-0 z-50 border-b border-line bg-ivory/95 backdrop-blur-[2px]">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-2 focus:z-[100] focus:bg-ink focus:px-4 focus:py-2 focus:text-white">
        Skip to content
      </a>
      <div className="wrap grid h-[4.5rem] grid-cols-[auto_1fr_auto] items-center gap-6 md:grid-cols-[1fr_auto_1fr]">
        <div className="flex items-center gap-1">
          <button className={`${iconBtn} -ml-3 md:hidden`} aria-label="Open menu" aria-expanded={menu} onClick={() => setMenu(!menu)}>
            <svg width="22" height="22" viewBox="0 0 22 22" fill="none" stroke="currentColor" strokeWidth="1.2">
              {menu ? <path d="M5 5l12 12M17 5L5 17" /> : <path d="M3 7h16M3 15h16" />}
            </svg>
          </button>
          <Link href="/" aria-label="Rorn — home" className="hidden md:block">
            <Wordmark />
          </Link>
        </div>

        <Link href="/" aria-label="Rorn — home" className="justify-self-center md:hidden">
          <Wordmark className="text-[1.7rem]" />
        </Link>
        <nav aria-label="Primary" className="hidden items-center gap-10 md:flex">
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} className="nav-link" aria-current={n.href === "/" ? (pathname === "/" ? "page" : undefined) : pathname.startsWith(n.href) ? "page" : undefined}>
              {n.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center justify-end gap-0 md:-mr-3">
          <button className={iconBtn} aria-label="Search" onClick={() => setSearch(true)}>{Icon.search}</button>
          <Link href="/orders" className={`${iconBtn} hidden sm:flex`} aria-label="My purchases">{Icon.user}</Link>
          <button className={`${iconBtn} -mr-2 md:mr-0`} aria-label={`Shopping bag, ${count} item${count === 1 ? "" : "s"}`} onClick={() => setOpen(true)}>
            {Icon.bag}
            {count > 0 && (
              <span className="absolute right-1 top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-ink px-1 text-[10px] font-medium leading-none text-white">{count}</span>
            )}
          </button>
        </div>
      </div>

      {/* Mobile menu */}
      <div className={`acc-panel md:hidden ${menu ? "border-t border-line" : ""}`} data-open={menu}>
        <div>
          <nav aria-label="Mobile" className="wrap flex flex-col py-3">
            {[...NAV, { href: "/orders", label: "My purchases" }, { href: "/contact", label: "Contact" }].map((n) => (
              <Link key={n.href} href={n.href} tabIndex={menu ? 0 : -1} className="serif border-b border-line py-3.5 text-2xl last:border-0">
                {n.label}
              </Link>
            ))}
          </nav>
        </div>
      </div>

      {/* Search */}
      <div className={`acc-panel ${search ? "border-t border-line bg-ivory" : ""}`} data-open={search}>
        <div>
          <form
            role="search"
            className="wrap flex items-center gap-3 py-4"
            onSubmit={(e) => {
              e.preventDefault();
              const term = q.trim();
              router.push(term ? `/shop?q=${encodeURIComponent(term)}` : "/shop");
              setSearch(false);
            }}
          >
            <label htmlFor="site-search" className="sr-only">Search the shop</label>
            <input id="site-search" ref={input} tabIndex={search ? 0 : -1} className="serif w-full bg-transparent py-2 text-2xl outline-none placeholder:text-muted/70 md:text-3xl" placeholder="Search the collection…" value={q} onChange={(e) => setQ(e.target.value)} autoComplete="off" />
            <button tabIndex={search ? 0 : -1} className="btn btn-primary btn-sm">Search</button>
            <button type="button" tabIndex={search ? 0 : -1} onClick={() => setSearch(false)} aria-label="Close search" className="p-2 text-muted hover:text-ink">
              <svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.2"><path d="M4 4l12 12M16 4L4 16" /></svg>
            </button>
          </form>
        </div>
      </div>
    </header>
  );
}
