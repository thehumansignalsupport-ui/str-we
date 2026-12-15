import path from "node:path";
import { fs, MIME_BY_EXT, PUBLIC_DIR, resolveInside, statFile } from "@/lib/storage";
import { Readable } from "node:stream";

export const dynamic = "force-dynamic";

/** Serves PUBLIC images (covers, gallery, sample pages). Paid files live elsewhere and are never served here. */
export async function GET(_req: Request, { params }: { params: Promise<{ name: string }> }) {
  const { name } = await params;
  const ext = path.extname(name).toLowerCase();
  const full = resolveInside(PUBLIC_DIR, name);
  const type = MIME_BY_EXT[ext];
  const stat = full && type ? await statFile(full) : null;
  if (!full || !type || !stat) return new Response("Not found", { status: 404 });
  return new Response(Readable.toWeb(fs.createReadStream(full)) as ReadableStream, {
    headers: {
      "Content-Type": type,
      "Content-Length": String(stat.size),
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
