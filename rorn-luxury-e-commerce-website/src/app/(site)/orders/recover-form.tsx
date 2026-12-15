"use client";

import { useActionState } from "react";
import { requestRecovery, type RecoverState } from "./actions";

export function RecoverForm() {
  const [state, action, pending] = useActionState<RecoverState, FormData>(requestRecovery, { done: false });
  if (state.done) {
    return (
      <div className="border border-line bg-cream/60 p-8" role="status">
        <h2 className="serif text-3xl">Check your inbox.</h2>
        <p className="mt-3 text-muted">If there are purchases linked to that email address, we have sent you a message with links to your orders. It can take a few minutes to arrive — please check your spam folder too.</p>
      </div>
    );
  }
  return (
    <form action={action} className="space-y-5" noValidate>
      <div>
        <label htmlFor="rec-email" className="label">Email used at checkout</label>
        <input id="rec-email" name="email" type="email" required autoComplete="email" className="field" />
      </div>
      {state.error && <p role="alert" className="text-sm text-[#8a3b2e]">{state.error}</p>}
      <button className="btn btn-primary" disabled={pending}>{pending ? "Sending…" : "Email me my links"}</button>
    </form>
  );
}
