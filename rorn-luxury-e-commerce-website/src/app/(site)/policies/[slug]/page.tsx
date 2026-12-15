import { notFound } from "next/navigation";
import Link from "next/link";
import { RichText } from "@/components/ui";
import { getSettings } from "@/lib/settings";

const TITLES = {
  privacy: "Privacy Policy",
  terms: "Terms and Conditions",
  refund: "Refund Policy",
  licence: "Digital Product Licence",
} as const;
type Slug = keyof typeof TITLES;

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return { title: TITLES[slug as Slug] ?? "Policy" };
}

export default async function PolicyPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!(slug in TITLES)) notFound();
  const s = await getSettings();
  return (
    <div className="wrap grid gap-10 pt-12 md:grid-cols-12 md:pt-20">
      <header className="md:col-span-4">
        <p className="eyebrow mb-4">Policies</p>
        <h1 className="display text-5xl md:text-6xl">{TITLES[slug as Slug]}</h1>
        <ul className="mt-10 space-y-2 text-sm text-muted">
          {(Object.keys(TITLES) as Slug[]).map((k) => (
            <li key={k}><Link href={`/policies/${k}`} className={k === slug ? "text-ink" : "hover:text-ink"}>{TITLES[k]}</Link></li>
          ))}
        </ul>
      </header>
      <div className="md:col-span-7 md:col-start-6"><RichText text={s.policies[slug as Slug]} /></div>
    </div>
  );
}
