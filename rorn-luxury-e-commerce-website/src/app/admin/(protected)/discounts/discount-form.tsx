"use client";

import { useActionState } from "react";
import { addDiscount, type FormState } from "../../actions";

export function DiscountForm({ currency }: { currency: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(addDiscount, {});
  return (
    <form action={action} className="mt-8 grid gap-4 border border-line bg-white p-5 sm:grid-cols-2">
      <div><label className="label" htmlFor="code">Code</label><input id="code" name="code" className="field uppercase" placeholder="WELCOME10" required /></div>
      <div><label className="label" htmlFor="type">Type</label><select id="type" name="type" className="field"><option value="percent">Percentage off</option><option value="fixed">Fixed amount off ({currency})</option></select></div>
      <div><label className="label" htmlFor="value">Amount (% or {currency})</label><input id="value" name="value" inputMode="decimal" className="field" required placeholder="10" /></div>
      <div><label className="label" htmlFor="maxUses">Max uses (optional)</label><input id="maxUses" name="maxUses" inputMode="numeric" className="field" /></div>
      <div><label className="label" htmlFor="expires">Expires on (optional)</label><input id="expires" name="expires" type="date" className="field" /></div>
      <div className="flex items-end"><button className="btn btn-primary" disabled={pending}>{pending ? "Creating…" : "Create code"}</button></div>
      {state.error && <p role="alert" className="text-sm text-[#8a3b2e] sm:col-span-2">{state.error}</p>}
      {state.ok && <p role="status" className="text-sm text-accent sm:col-span-2">{state.message}</p>}
    </form>
  );
}
