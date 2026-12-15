"use client";

import { useActionState } from "react";
import { changePassword, type FormState } from "../../actions";

export function PasswordForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(changePassword, {});
  return (
    <form action={action} className="mt-4 max-w-sm space-y-4">
      <div><label className="label" htmlFor="current">Current password</label><input id="current" name="current" type="password" className="field" required autoComplete="current-password" /></div>
      <div><label className="label" htmlFor="next">New password (12+ characters)</label><input id="next" name="next" type="password" className="field" required autoComplete="new-password" /></div>
      {state.error && <p role="alert" className="text-sm text-[#8a3b2e]">{state.error}</p>}
      {state.ok && <p role="status" className="text-sm text-accent">{state.message}</p>}
      <button className="btn btn-primary btn-sm" disabled={pending}>Update password</button>
    </form>
  );
}
