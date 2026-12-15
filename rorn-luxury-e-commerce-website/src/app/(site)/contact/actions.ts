"use server";

import { db } from "@/db";
import { contactMessages } from "@/db/schema";
import { sendEmail } from "@/lib/email";
import { isEmail } from "@/lib/format";
import { clientIp, rateLimit } from "@/lib/security";
import { getSettings } from "@/lib/settings";

import { CONTACT_CATEGORIES } from "./categories";

export type ContactState = { ok: boolean; errors?: Record<string, string>; message?: string };

export async function submitContact(_prev: ContactState, fd: FormData): Promise<ContactState> {
  // Honeypot: real people never fill this hidden field.
  if (String(fd.get("website") || "")) return { ok: true };
  const opened = Number(fd.get("ts") || 0);
  if (!opened || Date.now() - opened < 2500) {
    return { ok: false, message: "That was a little quick — please check your message and send it again." };
  }
  const ip = await clientIp();
  if (!rateLimit(`contact:${ip}`, 5, 60 * 60_000)) {
    return { ok: false, message: "You have sent several messages recently. Please try again later." };
  }

  const name = String(fd.get("name") || "").trim();
  const email = String(fd.get("email") || "").trim();
  const orderNumber = String(fd.get("orderNumber") || "").trim().toUpperCase();
  const category = String(fd.get("category") || "");
  const message = String(fd.get("message") || "").trim();

  const errors: Record<string, string> = {};
  if (name.length < 2) errors.name = "Please enter your name.";
  if (name.length > 100) errors.name = "That name is too long.";
  if (!isEmail(email)) errors.email = "Please enter a valid email address so we can reply.";
  if (!CONTACT_CATEGORIES.includes(category)) errors.category = "Please choose a category.";
  if (orderNumber && !/^RN-[A-Z0-9]{8}$/.test(orderNumber)) errors.orderNumber = "Order numbers look like RN-ABCD2345. You can leave this blank.";
  if (message.length < 10) errors.message = "Please tell us a little more (at least 10 characters).";
  if (message.length > 4000) errors.message = "Please keep your message under 4,000 characters.";
  if ((message.match(/https?:\/\//g) || []).length > 3) errors.message = "Please remove some of the links from your message.";
  if (Object.keys(errors).length) return { ok: false, errors };

  await db.insert(contactMessages).values({ name, email, orderNumber: orderNumber || null, category, message });

  const settings = await getSettings();
  if (settings.contactEmail) {
    await sendEmail({
      to: settings.contactEmail,
      subject: `[Rorn] ${category} from ${name}`,
      text: `From: ${name} <${email}>\nCategory: ${category}\nOrder: ${orderNumber || "—"}\n\n${message}`,
    });
  }
  return { ok: true };
}
