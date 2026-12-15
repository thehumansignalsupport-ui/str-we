"use client";

import { useActionState } from "react";
import { login, setupAdmin, type FormState } from "./actions";

export function AuthForm({ mode }: { mode: "login" | "setup" }) {
  const [state, action, pending] = useActionState<FormState, FormData>(mode === "login" ? login : setupAdmin, {});
  return (
    <form action={action} className="mt-8 space-y-5">
      {mode === "setup" && (
        <div>
          <label className="label" htmlFor="key">Setup key</label>
          <input id="key" name="key" type="password" className="field" required autoComplete="off" />
          <p className="mt-1 text-xs text-muted">The ADMIN_SETUP_KEY value from your environment variables.</p>
        </div>
      )}
      <div>
        <label className="label" htmlFor="email">Email</label>
        <input id="email" name="email" type="email" className="field" required autoComplete="username" />
      </div>
      <div>
        <label className="label" htmlFor="password">Password {mode === "setup" && <span className="normal-case tracking-normal">(12+ characters)</span>}</label>
        <input id="password" name="password" type="password" className="field" required autoComplete={mode === "login" ? "current-password" : "new-password"} />
      </div>
      {mode === "setup" && (
        <div>
          <label className="label" htmlFor="confirm">Confirm password</label>
          <input id="confirm" name="confirm" type="password" className="field" required autoComplete="new-password" />
        </div>
      )}
      {state.error && <p role="alert" className="text-sm text-[#8a3b2e]">{state.error}</p>}
      <button className="btn btn-primary w-full" disabled={pending}>{pending ? "Please wait…" : mode === "login" ? "Sign in" : "Create admin account"}</button>
    </form>
  );
}
