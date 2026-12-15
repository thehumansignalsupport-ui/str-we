import { desc } from "drizzle-orm";
import { db } from "@/db";
import { contactMessages } from "@/db/schema";
import { formatDate } from "@/lib/format";
import { messageAction } from "../../actions";

export const metadata = { title: "Messages" };

export default async function AdminMessages() {
  const rows = await db.select().from(contactMessages).orderBy(desc(contactMessages.createdAt)).limit(200);
  return (
    <div className="max-w-3xl">
      <h1 className="serif text-5xl">Messages</h1>
      <p className="mt-3 text-sm text-muted">Enquiries from the contact form. Reply using the customer&apos;s email address.</p>
      {rows.length === 0 ? <p className="mt-8 border border-line bg-white p-8 text-muted">No messages yet.</p> : (
        <ul className="mt-8 divide-y divide-line border-y border-line bg-white">
          {rows.map((m) => (
            <li key={m.id} className="space-y-2 px-4 py-5 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p><span className="font-medium">{m.name}</span> · <a className="underline underline-offset-4" href={`mailto:${m.email}`}>{m.email}</a></p>
                <span className={`px-2 py-0.5 text-xs ${m.status === "new" ? "bg-[#f0dcd6] text-[#8a3b2e]" : "bg-line text-muted"}`}>{m.status}</span>
              </div>
              <p className="text-xs text-muted">{m.category} · {formatDate(m.createdAt)}{m.orderNumber ? ` · Order ${m.orderNumber}` : ""}</p>
              <p className="whitespace-pre-wrap text-[#3d3b36]">{m.message}</p>
              <div className="flex gap-4">
                <form action={messageAction}><input type="hidden" name="id" value={m.id} /><input type="hidden" name="op" value={m.status === "new" ? "handled" : "new"} /><button className="underline underline-offset-4">{m.status === "new" ? "Mark as handled" : "Mark as new"}</button></form>
                <form action={messageAction}><input type="hidden" name="id" value={m.id} /><input type="hidden" name="op" value="delete" /><button className="text-[#8a3b2e] underline underline-offset-4">Delete</button></form>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
