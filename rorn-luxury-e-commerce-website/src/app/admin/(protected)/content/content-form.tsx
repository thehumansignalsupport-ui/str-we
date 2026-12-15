"use client";

import { useActionState, useState } from "react";
import { saveContent, type FormState } from "../../actions";
import type { Settings } from "@/lib/settings";

function Field({ label, name, value, rows, hint }: { label: string; name: string; value: string; rows?: number; hint?: string }) {
  return (
    <div>
      <label className="label" htmlFor={name}>{label}</label>
      {rows ? <textarea id={name} name={name} rows={rows} defaultValue={value} className="field" /> : <input id={name} name={name} defaultValue={value} className="field" />}
      {hint && <p className="mt-1 text-xs text-muted">{hint}</p>}
    </div>
  );
}

function H({ children }: { children: React.ReactNode }) {
  return <h2 className="serif border-t border-line pt-8 text-3xl">{children}</h2>;
}

export function ContentForm({ s }: { s: Settings }) {
  const [state, action, pending] = useActionState<FormState, FormData>(saveContent, {});
  const [faq, setFaq] = useState(s.faq);
  return (
    <form action={action} className="max-w-3xl space-y-6">
      <H>General</H>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Currency code" name="currency" value={s.currency} hint="e.g. GBP, USD, EUR. Applies to all prices. Change only before you have orders." />
        <Field label="Contact email (public)" name="contactEmail" value={s.contactEmail} hint="Leave blank to show only the contact form." />
      </div>
      <Field label="Short brand description (footer)" name="brandDescription" value={s.brandDescription} rows={2} />
      <Field label="Contact page note" name="contactNote" value={s.contactNote} rows={2} />
      <Field label="Social media links" name="social" value={s.social.map((x) => `${x.label} | ${x.url}`).join("\n")} rows={3} hint="One per line: Label | https://link — e.g. Instagram | https://instagram.com/yourname. Leave blank to show none." />

      <H>Homepage</H>
      <Field label="Headline" name="heroHeadline" value={s.heroHeadline} />
      <Field label="Supporting text" name="heroText" value={s.heroText} rows={2} />
      <Field label="Button label" name="heroCta" value={s.heroCta} />
      <p className="text-xs text-muted">Featured products are chosen on the Products page with the “Feature” button.</p>

      <H>About page</H>
      <Field label="Heading" name="aboutHeading" value={s.aboutHeading} />
      <Field label="Main text" name="aboutBody" value={s.aboutBody} rows={8} hint="Blank line = new paragraph. Only write what is true — no invented history." />
      <Field label="Philosophy" name="aboutPhilosophy" value={s.aboutPhilosophy} rows={3} />
      <Field label="Design principles" name="designPrinciples" value={s.designPrinciples.map((d) => `${d.title} | ${d.text}`).join("\n")} rows={4} hint="One per line: Title | Description" />
      <Field label="Commitment to quality" name="aboutQuality" value={s.aboutQuality} rows={4} />

      <H>FAQ</H>
      <input type="hidden" name="faq" value={JSON.stringify(faq)} />
      {faq.map((q, i) => (
        <div key={i} className="space-y-2 border border-line bg-white p-3">
          <input className="field" aria-label="Question" value={q.q} onChange={(e) => setFaq(faq.map((x, n) => (n === i ? { ...x, q: e.target.value } : x)))} />
          <textarea className="field" aria-label="Answer" rows={3} value={q.a} onChange={(e) => setFaq(faq.map((x, n) => (n === i ? { ...x, a: e.target.value } : x)))} />
          <button type="button" className="text-xs text-[#8a3b2e] underline" onClick={() => setFaq(faq.filter((_, n) => n !== i))}>Remove</button>
        </div>
      ))}
      <button type="button" className="btn btn-secondary btn-sm" onClick={() => setFaq([...faq, { q: "", a: "" }])}>Add question</button>

      <H>Policies</H>
      <p className="text-sm text-muted">Starter wording is provided. Please review each policy so it matches how you actually run your business, and consider legal advice for your country. Use “## Heading” for headings and blank lines between paragraphs.</p>
      <Field label="Privacy Policy" name="policy_privacy" value={s.policies.privacy} rows={10} />
      <Field label="Terms and Conditions" name="policy_terms" value={s.policies.terms} rows={10} />
      <Field label="Refund Policy" name="policy_refund" value={s.policies.refund} rows={10} />
      <Field label="Digital Product Licence" name="policy_licence" value={s.policies.licence} rows={10} />

      <div className="sticky bottom-0 -mx-5 flex items-center gap-4 border-t border-line bg-ivory/95 px-5 py-4 md:-mx-10 md:px-10">
        <button className="btn btn-primary" disabled={pending}>{pending ? "Saving…" : "Save changes"}</button>
        {state.error && <p role="alert" className="text-sm text-[#8a3b2e]">{state.error}</p>}
        {state.ok && <p role="status" className="text-sm text-accent">{state.message}</p>}
      </div>
    </form>
  );
}
