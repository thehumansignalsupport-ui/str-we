"use client";

import { useActionState, useState } from "react";
import { submitContact, type ContactState } from "./actions";
import { CONTACT_CATEGORIES } from "./categories";

const initial: ContactState = { ok: false };

export function ContactForm({ initialCategory }: { initialCategory?: string }) {
  const [state, action, pending] = useActionState(submitContact, initial);
  const [opened] = useState(() => Date.now());
  const err = (k: string) => state.errors?.[k];

  if (state.ok) {
    return (
      <div className="border border-line bg-cream/60 p-8" role="status">
        <h2 className="serif text-3xl">Thank you — your message has been received.</h2>
        <p className="mt-3 text-muted">We have saved your enquiry and will reply to the email address you provided.</p>
      </div>
    );
  }

  return (
    <form action={action} className="space-y-6" noValidate>
      {state.message && <p role="alert" className="border border-[#8a3b2e]/40 bg-[#8a3b2e]/5 p-4 text-sm text-[#8a3b2e]">{state.message}</p>}
      <input type="hidden" name="ts" value={opened} />
      <div className="absolute -left-[9999px]" aria-hidden="true">
        <label>Website<input name="website" tabIndex={-1} autoComplete="off" /></label>
      </div>

      <div className="grid gap-6 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="name">Name</label>
          <input id="name" name="name" className="field" autoComplete="name" required aria-invalid={!!err("name")} aria-describedby={err("name") ? "e-name" : undefined} />
          {err("name") && <p id="e-name" className="mt-1.5 text-xs text-[#8a3b2e]">{err("name")}</p>}
        </div>
        <div>
          <label className="label" htmlFor="email">Email address</label>
          <input id="email" name="email" type="email" className="field" autoComplete="email" required aria-invalid={!!err("email")} aria-describedby={err("email") ? "e-email" : undefined} />
          {err("email") && <p id="e-email" className="mt-1.5 text-xs text-[#8a3b2e]">{err("email")}</p>}
        </div>
      </div>
      <div className="grid gap-6 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="category">Enquiry category</label>
          <select id="category" name="category" className="field" defaultValue={initialCategory && CONTACT_CATEGORIES.includes(initialCategory) ? initialCategory : CONTACT_CATEGORIES[0]}>
            {CONTACT_CATEGORIES.map((c) => <option key={c}>{c}</option>)}
          </select>
          {err("category") && <p className="mt-1.5 text-xs text-[#8a3b2e]">{err("category")}</p>}
        </div>
        <div>
          <label className="label" htmlFor="orderNumber">Order number <span className="normal-case tracking-normal">(optional)</span></label>
          <input id="orderNumber" name="orderNumber" className="field uppercase" placeholder="RN-ABCD2345" aria-invalid={!!err("orderNumber")} />
          {err("orderNumber") && <p className="mt-1.5 text-xs text-[#8a3b2e]">{err("orderNumber")}</p>}
        </div>
      </div>
      <div>
        <label className="label" htmlFor="message">Message</label>
        <textarea id="message" name="message" rows={7} className="field" required aria-invalid={!!err("message")} />
        {err("message") && <p className="mt-1.5 text-xs text-[#8a3b2e]">{err("message")}</p>}
      </div>
      <button className="btn btn-primary" disabled={pending}>{pending ? "Sending…" : "Send message"}</button>
    </form>
  );
}
