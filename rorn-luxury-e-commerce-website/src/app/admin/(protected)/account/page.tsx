import { requireAdmin } from "@/lib/auth";
import { simulatorEnabled, stripeMode } from "@/lib/stripe";
import { logout } from "../../actions";
import { PasswordForm } from "./password-form";

export const metadata = { title: "Account & setup" };

export default async function AccountPage() {
  const admin = await requireAdmin();
  const row = (label: string, ok: boolean, detail: string) => (
    <li className="flex items-start justify-between gap-4 px-4 py-3 text-sm">
      <span>{label}</span>
      <span className={ok ? "text-[#3f5130]" : "text-[#8a3b2e]"}>{ok ? "✓ " : "✗ "}{detail}</span>
    </li>
  );
  const sm = stripeMode();
  return (
    <div className="max-w-2xl">
      <h1 className="serif text-5xl">Account &amp; setup</h1>
      <p className="mt-3 text-sm text-muted">Signed in as {admin.email}</p>
      <form action={logout} className="mt-4"><button className="btn btn-secondary btn-sm">Sign out</button></form>

      <h2 className="serif mt-12 text-3xl">Go-live checklist</h2>
      <p className="mt-2 text-sm text-muted">These are read from your environment variables. Nothing here is shown as connected unless it is configured.</p>
      <ul className="mt-4 divide-y divide-line border-y border-line bg-white">
        {row("Stripe secret key", sm !== "none", sm === "none" ? "not set" : `${sm} mode`)}
        {row("Stripe webhook secret", !!process.env.STRIPE_WEBHOOK_SECRET, process.env.STRIPE_WEBHOOK_SECRET ? "set" : "not set")}
        {row("Email provider (Resend)", !!(process.env.RESEND_API_KEY && process.env.EMAIL_FROM), process.env.RESEND_API_KEY && process.env.EMAIL_FROM ? "set" : "not set — confirmation emails are not sent")}
        {row("Public site address", /^https:\/\//.test(process.env.SITE_URL || ""), process.env.SITE_URL || "not set")}
        {row("Payment simulator", !simulatorEnabled(), simulatorEnabled() ? "ON — development only, turn off before launch" : "off")}
      </ul>

      <h2 className="serif mt-12 text-3xl">Change password</h2>
      <PasswordForm />
    </div>
  );
}
