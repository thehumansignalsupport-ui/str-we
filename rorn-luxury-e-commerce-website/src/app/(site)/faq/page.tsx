import Link from "next/link";
import { Accordion } from "@/components/accordion";
import { getSettings } from "@/lib/settings";

export const metadata = {
  title: "Frequently asked questions",
  description: "Answers about Rorn digital products, delivery, payment, downloads and refunds.",
};

export default async function FaqPage() {
  const s = await getSettings();
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: s.faq.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
  };
  return (
    <div className="wrap grid gap-10 pt-12 md:grid-cols-12 md:pt-20">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <header className="md:col-span-4">
        <p className="eyebrow mb-4">FAQ</p>
        <h1 className="display text-6xl md:text-7xl">Good to know.</h1>
        <p className="mt-6 max-w-xs text-muted">Can&apos;t find what you need? <Link href="/contact" className="link-quiet">Contact us</Link>.</p>
      </header>
      <div className="md:col-span-7 md:col-start-6"><Accordion items={s.faq} /></div>
    </div>
  );
}
