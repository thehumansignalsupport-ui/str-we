import Link from "next/link";
import type { ReactNode } from "react";
import { Wordmark } from "@/components/header";
import { requireAdmin } from "@/lib/auth";
import { logout } from "../actions";

const NAV = [
  ["/admin", "Overview"],
  ["/admin/products", "Products"],
  ["/admin/categories", "Categories"],
  ["/admin/orders", "Orders"],
  ["/admin/discounts", "Discount codes"],
  ["/admin/reviews", "Reviews"],
  ["/admin/messages", "Messages"],
  ["/admin/content", "Site content"],
  ["/admin/account", "Account & setup"],
];

export default async function ProtectedLayout({ children }: { children: ReactNode }) {
  const admin = await requireAdmin(); // server-side authorisation for every admin page
  return (
    <div className="md:grid md:grid-cols-[15rem_1fr]">
      <aside className="border-b border-line bg-cream/60 md:min-h-screen md:border-b-0 md:border-r">
        <div className="flex items-center justify-between px-5 py-4 md:block md:py-8">
          <Link href="/admin"><Wordmark className="text-3xl" /></Link>
          <p className="text-xs text-muted md:mt-2">Admin</p>
        </div>
        <nav aria-label="Admin" className="flex gap-1 overflow-x-auto px-3 pb-3 md:block md:space-y-1 md:px-3">
          {NAV.map(([href, label]) => (
            <Link key={href} href={href} className="block whitespace-nowrap px-3 py-2 text-sm text-ink hover:bg-ivory">{label}</Link>
          ))}
          <Link href="/" target="_blank" className="block whitespace-nowrap px-3 py-2 text-sm text-muted hover:bg-ivory">View site ↗</Link>
        </nav>
        <div className="hidden px-5 py-6 text-xs text-muted md:block">
          <p className="truncate">{admin.email}</p>
          <form action={logout}><button className="mt-2 underline underline-offset-4 hover:text-ink">Sign out</button></form>
        </div>
      </aside>
      <div className="min-w-0 px-5 py-8 md:px-10 md:py-12">{children}</div>
    </div>
  );
}
