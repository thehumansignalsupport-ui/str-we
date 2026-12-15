import Link from "next/link";
import { getSettings } from "@/lib/settings";
import { ContactForm } from "./contact-form";

export const metadata = {
  title: "Contact",
  description: "Get in touch with Rorn about a product, a download or an order.",
};

export default async function ContactPage({ searchParams }: { searchParams: Promise<{ topic?: string }> }) {
  const [s, sp] = await Promise.all([getSettings(), searchParams]);
  return (
    <div className="wrap grid gap-12 pt-12 md:grid-cols-12 md:pt-20">
      <header className="md:col-span-5">
        <p className="eyebrow mb-4">Contact</p>
        <h1 className="display text-6xl md:text-7xl">Get in touch.</h1>
        <p className="mt-6 max-w-sm text-muted">{s.contactNote}</p>
        {s.contactEmail && (
          <p className="mt-8 text-sm">
            <span className="label">Email</span>
            <a href={`mailto:${s.contactEmail}`} className="link-quiet">{s.contactEmail}</a>
          </p>
        )}
        <p className="mt-10 max-w-sm text-sm text-muted">
          Lost a download link? You don&apos;t need to contact us — <Link href="/orders" className="link-quiet">recover your purchases</Link> with your email address.
        </p>
      </header>
      <div className="md:col-span-6 md:col-start-7"><ContactForm initialCategory={sp.topic} /></div>
    </div>
  );
}
