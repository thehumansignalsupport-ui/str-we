import { getAdmin } from "@/lib/auth";
import { ipFromRequest, rateLimit } from "@/lib/security";
import { saveImage, savePrivateFile } from "@/lib/storage";

export const dynamic = "force-dynamic";

/** Admin-only uploads. Images go to public storage; digital files go to PRIVATE storage. */
export async function POST(req: Request) {
  const admin = await getAdmin();
  if (!admin) return Response.json({ error: "Not signed in." }, { status: 401 });
  if (!rateLimit(`upload:${ipFromRequest(req)}`, 120, 10 * 60_000)) return Response.json({ error: "Too many uploads." }, { status: 429 });
  try {
    const fd = await req.formData();
    const file = fd.get("file");
    const kind = fd.get("kind");
    if (!(file instanceof File) || file.size === 0) return Response.json({ error: "No file received." }, { status: 400 });
    if (kind === "image") return Response.json({ url: await saveImage(file) });
    if (kind === "file") return Response.json(await savePrivateFile(file));
    return Response.json({ error: "Unknown upload type." }, { status: 400 });
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : "Upload failed." }, { status: 400 });
  }
}
