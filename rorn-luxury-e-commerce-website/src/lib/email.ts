/**
 * Transactional email via Resend (https://resend.com) using plain fetch.
 * If RESEND_API_KEY / EMAIL_FROM are not set, nothing is sent: the message is
 * written to the server log and `sent: false` is returned. The site never claims
 * an email was delivered unless the provider accepted it.
 */
export async function sendEmail(opts: { to: string; subject: string; text: string; html?: string }) {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  if (!key || !from) {
    console.log(`[email not sent: provider not configured] to=${opts.to} subject="${opts.subject}"\n${opts.text}`);
    return { sent: false as const };
  }
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from, to: [opts.to], subject: opts.subject, text: opts.text, html: opts.html }),
    });
    if (!res.ok) {
      console.error("[email] provider rejected message", res.status, await res.text());
      return { sent: false as const };
    }
    return { sent: true as const };
  } catch (e) {
    console.error("[email] failed", e);
    return { sent: false as const };
  }
}

export const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] as string);

export function emailShell(inner: string) {
  return `<div style="background:#F7F4EE;padding:32px 16px;font-family:Georgia,serif;color:#201F1C"><div style="max-width:560px;margin:auto;background:#fff;border:1px solid #DDD7CC;padding:32px"><p style="font-size:28px;letter-spacing:.04em;margin:0 0 24px">Rorn</p>${inner}</div></div>`;
}
