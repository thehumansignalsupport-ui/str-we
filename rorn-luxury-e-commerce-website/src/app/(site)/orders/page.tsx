import Link from "next/link";
import { RecoverForm } from "./recover-form";

export const metadata = { title: "My purchases", description: "Recover your Rorn purchases and download links.", robots: { index: false } };

export default async function OrdersPage({ searchParams }: { searchParams: Promise<{ expired?: string }> }) {
  const sp = await searchParams;
  return (
    <div className="wrap grid gap-12 pt-12 md:grid-cols-12 md:pt-20">
      <header className="md:col-span-5">
        <p className="eyebrow mb-4">My purchases</p>
        <h1 className="display text-6xl md:text-7xl">Find your downloads.</h1>
        <p className="mt-6 max-w-sm text-muted">No account needed. Enter the email you used at checkout and we&apos;ll send you links to your orders, each with a fresh download button.</p>
        {sp.expired && <p role="status" className="mt-6 border border-line bg-cream/60 p-4 text-sm">That download link has expired for your security. Request a new one below.</p>}
      </header>
      <div className="md:col-span-5 md:col-start-8">
        <RecoverForm />
        <p className="mt-8 text-sm text-muted">Still stuck? <Link href="/contact?topic=Download%20issue" className="link-quiet">Contact us</Link> with your order number.</p>
      </div>
    </div>
  );
}
