import { count } from "drizzle-orm";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { adminUsers } from "@/db/schema";
import { getAdmin } from "@/lib/auth";
import { Wordmark } from "@/components/header";
import { AuthForm } from "../auth-form";

export const metadata = { title: "Sign in" };

export default async function LoginPage() {
  if (await getAdmin()) redirect("/admin");
  const [{ n }] = await db.select({ n: count() }).from(adminUsers);
  if (n === 0) redirect("/admin/setup");
  return (
    <div className="mx-auto max-w-sm px-6 py-24">
      <Wordmark className="text-4xl" />
      <h1 className="serif mt-10 text-4xl">Admin sign in</h1>
      <AuthForm mode="login" />
    </div>
  );
}
