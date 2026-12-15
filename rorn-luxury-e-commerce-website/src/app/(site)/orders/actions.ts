"use server";

import { and, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { orderItems, orders } from "@/db/schema";
import { sendEmail } from "@/lib/email";
import { isEmail } from "@/lib/format";
import { orderUrl } from "@/lib/orders";
import { clientIp, rateLimit } from "@/lib/security";

export type RecoverState = { done: boolean; error?: string };

export async function requestRecovery(_p: RecoverState, fd: FormData): Promise<RecoverState> {
  const email = String(fd.get("email") || "").trim().toLowerCase();
  if (!isEmail(email)) return { done: false, error: "Please enter the email address you used at checkout." };
  const ip = await clientIp();
  if (!rateLimit(`recover-ip:${ip}`, 8, 60 * 60_000) || !rateLimit(`recover-email:${email}`, 3, 60 * 60_000)) {
    return { done: false, error: "Too many requests. Please try again in an hour, or contact us for help." };
  }
  const found = await db
    .select()
    .from(orders)
    .where(and(eq(orders.email, email), eq(orders.status, "paid")))
    .orderBy(desc(orders.paidAt))
    .limit(20);
  if (found.length > 0) {
    const lines: string[] = [];
    for (const o of found) {
      const items = await db.select({ title: orderItems.title }).from(orderItems).where(eq(orderItems.orderId, o.id));
      lines.push(`${o.orderNumber} — ${items.map((i) => i.title).join(", ")}\n${orderUrl(o.orderNumber, o.accessToken)}`);
    }
    await sendEmail({
      to: email,
      subject: "Your Rorn purchases",
      text: `Here are the links to your Rorn purchases. Each page contains a fresh download button.\n\n${lines.join("\n\n")}\n\nIf you didn't request this, you can ignore this email.`,
    });
  }
  // Same response whether or not purchases exist: never reveals who has bought.
  return { done: true };
}
