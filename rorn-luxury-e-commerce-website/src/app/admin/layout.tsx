import type { ReactNode } from "react";

export const metadata = { title: { default: "Admin", template: "%s — Rorn Admin" }, robots: { index: false, follow: false } };

export default function AdminRoot({ children }: { children: ReactNode }) {
  return <div className="min-h-screen bg-ivory">{children}</div>;
}
