import { count } from "drizzle-orm";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { adminUsers } from "@/db/schema";
import { Wordmark } from "@/components/header";
import { AuthForm } from "../auth-form";

export const metadata = { title: "First-time setup" };

export default async function SetupPage() {
  const [{ n }] = await db.select({ n: count() }).from(adminUsers);
  if (n > 0) redirect("/admin/login");
  const configured = (process.env.ADMIN_SETUP_KEY || "").length >= 12;
  return (
    <div className="mx-auto max-w-sm px-6 py-24">
      <Wordmark className="text-4xl" />
      <h1 className="serif mt-10 text-4xl">Create the admin account</h1>
      <p className="mt-3 text-sm text-muted">This page works once, only while no admin exists. You need the ADMIN_SETUP_KEY from your environment variables.</p>
      {configured ? <AuthForm mode="setup" /> : <p className="mt-6 border border-line bg-cream p-4 text-sm">ADMIN_SETUP_KEY is missing or too short (12+ characters). Add it to your environment variables, redeploy, and reload this page.</p>}
    </div>
  );
}
