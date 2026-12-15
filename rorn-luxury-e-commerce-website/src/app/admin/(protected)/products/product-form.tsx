"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { saveProduct, type ProductPayload } from "../../actions";

type Cat = { id: number; name: string };
export type ProductFormInitial = Omit<ProductPayload, "price" | "pageCount" | "newCategory"> & { price: string; pageCount: string };

async function upload(file: File, kind: "image" | "file") {
  const fd = new FormData();
  fd.append("file", file);
  fd.append("kind", kind);
  const r = await fetch("/api/admin/upload", { method: "POST", body: fd });
  const d = await r.json();
  if (!r.ok) throw new Error(d.error || "Upload failed");
  return d;
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-5 border-t border-line pt-8" aria-label={title}>
      <h2 className="serif text-3xl">{title}</h2>
      {children}
    </section>
  );
}

function Lines({ label, hint, value, onChange }: { label: string; hint?: string; value: string[]; onChange: (v: string[]) => void }) {
  return (
    <div>
      <label className="label">{label}</label>
      <textarea className="field" rows={4} value={value.join("\n")} onChange={(e) => onChange(e.target.value.split("\n"))} />
      {hint && <p className="mt-1 text-xs text-muted">{hint}</p>}
    </div>
  );
}

function ImageList({ label, hint, urls, onChange, single }: { label: string; hint: string; urls: string[]; onChange: (u: string[]) => void; single?: boolean }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  async function add(files: FileList | null) {
    if (!files?.length) return;
    setBusy(true);
    setErr("");
    try {
      const out: string[] = [];
      for (const f of Array.from(files)) out.push((await upload(f, "image")).url);
      onChange(single ? out.slice(0, 1) : [...urls, ...out]);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Upload failed");
    }
    setBusy(false);
  }
  const move = (i: number, d: number) => {
    const n = [...urls];
    [n[i], n[i + d]] = [n[i + d], n[i]];
    onChange(n);
  };
  return (
    <div>
      <p className="label">{label}</p>
      <p className="mb-3 text-xs text-muted">{hint}</p>
      <ul className="mb-3 flex flex-wrap gap-3">
        {urls.map((u, i) => (
          <li key={u} className="w-28">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={u} alt="" className="aspect-[3/4] w-full border border-line bg-cream object-cover" />
            <div className="mt-1 flex justify-between text-xs">
              {!single && <><button type="button" disabled={i === 0} onClick={() => move(i, -1)} aria-label="Move earlier" className="px-1 disabled:opacity-30">←</button><button type="button" disabled={i === urls.length - 1} onClick={() => move(i, 1)} aria-label="Move later" className="px-1 disabled:opacity-30">→</button></>}
              <button type="button" onClick={() => onChange(urls.filter((x) => x !== u))} className="px-1 text-[#8a3b2e] underline">Remove</button>
            </div>
          </li>
        ))}
      </ul>
      <input type="file" accept="image/jpeg,image/png,image/webp,image/avif" multiple={!single} onChange={(e) => { add(e.target.files); e.target.value = ""; }} className="text-sm" disabled={busy} />
      {busy && <span className="ml-2 text-xs text-muted">Uploading…</span>}
      {err && <p role="alert" className="mt-1 text-xs text-[#8a3b2e]">{err}</p>}
    </div>
  );
}

export function ProductForm({ initial, categories, id }: { initial: ProductFormInitial; categories: Cat[]; id?: number }) {
  const router = useRouter();
  const [f, setF] = useState<ProductFormInitial & { newCategory: string }>({ ...initial, newCategory: "" });
  const [busy, setBusy] = useState(false);
  const [fileBusy, setFileBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((s) => ({ ...s, [k]: v }));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    const res = await saveProduct({ ...f, id });
    setBusy(false);
    if (!res.ok) return setMsg({ ok: false, text: res.error || "Could not save." });
    setMsg({ ok: true, text: "Saved." });
    if (!id && res.id) router.replace(`/admin/products/${res.id}`);
    else router.refresh();
  }

  async function onFile(file?: File) {
    if (!file) return;
    setFileBusy(true);
    setMsg(null);
    try {
      const d = await upload(file, "file");
      set("file", d);
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : "Upload failed" });
    }
    setFileBusy(false);
  }

  return (
    <form onSubmit={submit} className="max-w-3xl space-y-12">
      <Section title="Basics">
        <div><label className="label" htmlFor="title">Title</label><input id="title" className="field" value={f.title} onChange={(e) => set("title", e.target.value)} required /></div>
        <div className="grid gap-5 sm:grid-cols-2">
          <div><label className="label" htmlFor="price">Price</label><input id="price" className="field" inputMode="decimal" value={f.price} onChange={(e) => set("price", e.target.value)} placeholder="e.g. 12.00" required /><p className="mt-1 text-xs text-muted">In your store currency. Customers pay exactly this (plus tax if applicable).</p></div>
          <div><label className="label" htmlFor="slug">Web address</label><input id="slug" className="field" value={f.slug} onChange={(e) => set("slug", e.target.value)} placeholder="auto from title" /></div>
        </div>
        <div><label className="label" htmlFor="short">Short description</label><textarea id="short" className="field" rows={2} maxLength={300} value={f.shortDescription} onChange={(e) => set("shortDescription", e.target.value)} /><p className="mt-1 text-xs text-muted">Shown on cards and under the title. One or two sentences.</p></div>
        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="cat">Category</label>
            <select id="cat" className="field" value={f.categoryId ?? ""} onChange={(e) => set("categoryId", e.target.value ? Number(e.target.value) : null)}>
              <option value="">No category</option>
              {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
          <div><label className="label" htmlFor="newcat">…or create a new category</label><input id="newcat" className="field" placeholder="e.g. eBooks" value={f.newCategory} onChange={(e) => set("newCategory", e.target.value)} /></div>
        </div>
        <div><label className="label" htmlFor="tags">Tags</label><input id="tags" className="field" value={f.tags.join(", ")} onChange={(e) => set("tags", e.target.value.split(","))} placeholder="comma, separated" /></div>
      </Section>

      <Section title="Images">
        <ImageList single label="Cover image" hint="Portrait (3:4) works best. JPG, PNG or WebP, up to 8 MB." urls={f.cover ? [f.cover] : []} onChange={(u) => set("cover", u[0] ?? null)} />
        <ImageList label="Additional images" hint="Optional: mock-ups, detail shots." urls={f.gallery} onChange={(u) => set("gallery", u)} />
        <ImageList label="Preview pages" hint="Only the pages you upload here are shown publicly. Export a few real pages from your eBook as images. Never upload the full book." urls={f.previews} onChange={(u) => set("previews", u)} />
      </Section>

      <Section title="Digital file (private)">
        <p className="text-sm text-muted">Stored privately. Never publicly accessible — customers only receive it through a verified, expiring download link after payment.</p>
        {f.file && <p className="border border-line bg-white p-3 text-sm">Current file: <strong className="font-medium">{f.file.name}</strong> ({(f.file.size / 1024 / 1024).toFixed(1)} MB) <button type="button" onClick={() => set("file", null)} className="ml-3 text-[#8a3b2e] underline">Remove</button></p>}
        <input type="file" accept=".pdf,.epub,.zip,.docx,.xlsx,.pptx,.mobi" onChange={(e) => onFile(e.target.files?.[0])} disabled={fileBusy} className="text-sm" />
        {fileBusy && <span className="ml-2 text-xs text-muted">Uploading…</span>}
      </Section>

      <Section title="Specifications">
        <div className="grid gap-5 sm:grid-cols-2">
          <div><label className="label" htmlFor="fmt">File format</label><input id="fmt" className="field" value={f.fileFormat} onChange={(e) => set("fileFormat", e.target.value)} /></div>
          <div><label className="label" htmlFor="pages">Number of pages</label><input id="pages" className="field" inputMode="numeric" value={f.pageCount} onChange={(e) => set("pageCount", e.target.value)} /></div>
          <div><label className="label" htmlFor="lang">Language</label><input id="lang" className="field" value={f.language} onChange={(e) => set("language", e.target.value)} /></div>
          <div><label className="label" htmlFor="compat">Compatibility</label><input id="compat" className="field" value={f.compatibility} onChange={(e) => set("compatibility", e.target.value)} placeholder="e.g. Any PDF reader on phone, tablet or computer" /></div>
        </div>
      </Section>

      <Section title="Descriptions">
        <div><label className="label" htmlFor="desc">About this product</label><textarea id="desc" className="field" rows={6} value={f.description} onChange={(e) => set("description", e.target.value)} /><p className="mt-1 text-xs text-muted">Separate paragraphs with a blank line. Keep it concise.</p></div>
        <Lines label="Key benefits" hint="One per line. Shown beside the price." value={f.benefits} onChange={(v) => set("benefits", v)} />
        <Lines label="What you will learn" hint="One per line." value={f.learn} onChange={(v) => set("learn", v)} />
        <Lines label="What's included" hint="One per line." value={f.included} onChange={(v) => set("included", v)} />
        <Lines label="Who this is for" hint="One per line." value={f.audience} onChange={(v) => set("audience", v)} />
        <div>
          <p className="label">Product FAQ</p>
          {f.faq.map((q, i) => (
            <div key={i} className="mb-3 space-y-2 border border-line bg-white p-3">
              <input className="field" placeholder="Question" value={q.q} onChange={(e) => set("faq", f.faq.map((x, n) => (n === i ? { ...x, q: e.target.value } : x)))} />
              <textarea className="field" rows={2} placeholder="Answer" value={q.a} onChange={(e) => set("faq", f.faq.map((x, n) => (n === i ? { ...x, a: e.target.value } : x)))} />
              <button type="button" className="text-xs text-[#8a3b2e] underline" onClick={() => set("faq", f.faq.filter((_, n) => n !== i))}>Remove question</button>
            </div>
          ))}
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => set("faq", [...f.faq, { q: "", a: "" }])}>Add question</button>
        </div>
      </Section>

      <Section title="Visibility">
        <div className="max-w-xs">
          <label className="label" htmlFor="status">Status</label>
          <select id="status" className="field" value={f.status} onChange={(e) => set("status", e.target.value as typeof f.status)}>
            <option value="draft">Draft — hidden from customers</option>
            <option value="published">Published — visible and purchasable</option>
            <option value="archived">Archived — hidden, kept for records</option>
          </select>
        </div>
        <label className="flex items-center gap-3 text-sm"><input type="checkbox" checked={f.featured} onChange={(e) => set("featured", e.target.checked)} className="h-4 w-4" /> Feature this product (shown first on the homepage)</label>
        {initial.isPlaceholder && (
          <label className="flex items-start gap-3 border border-[#8a3b2e]/40 bg-[#8a3b2e]/5 p-3 text-sm"><input type="checkbox" checked={f.isPlaceholder} onChange={(e) => set("isPlaceholder", e.target.checked)} className="mt-1 h-4 w-4" /> <span>This is still a <strong className="font-medium">development placeholder</strong>. Placeholders can never be published. Replace the images, file and text with your real product, then untick this box.</span></label>
        )}
      </Section>

      <div className="sticky bottom-0 -mx-5 flex flex-wrap items-center gap-4 border-t border-line bg-ivory/95 px-5 py-4 md:-mx-10 md:px-10">
        <button className="btn btn-primary" disabled={busy || fileBusy}>{busy ? "Saving…" : "Save product"}</button>
        {msg && <p role="status" className={`text-sm ${msg.ok ? "text-accent" : "text-[#8a3b2e]"}`}>{msg.text}</p>}
      </div>
    </form>
  );
}
