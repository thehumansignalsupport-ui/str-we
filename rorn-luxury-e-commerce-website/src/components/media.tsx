"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export type Img = { url: string; alt: string; kind: "cover" | "gallery" | "preview" };

const MAX_ZOOM = 3;

export function Lightbox({ images, start, onClose, title }: { images: Img[]; start: number; onClose: () => void; title: string }) {
  const [i, setI] = useState(start);
  const [zoom, setZoom] = useState(1);
  const [fs, setFs] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const touch = useRef<{ x: number; y: number; dist: number; zoom: number; t: number } | null>(null);
  const lastTap = useRef(0);
  const closeBtn = useRef<HTMLButtonElement>(null);

  const go = useCallback(
    (d: number) => {
      setZoom(1);
      setI((n) => (n + d + images.length) % images.length);
    },
    [images.length],
  );
  const setZ = (z: number) => setZoom(Math.min(MAX_ZOOM, Math.max(1, Math.round(z * 100) / 100)));

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeBtn.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      else if (e.key === "ArrowRight") go(1);
      else if (e.key === "ArrowLeft") go(-1);
      else if (e.key === "+" || e.key === "=") setZoom((z) => Math.min(MAX_ZOOM, z + 0.5));
      else if (e.key === "-") setZoom((z) => Math.max(1, z - 0.5));
      else if (e.key === "Tab" && root.current) {
        const f = root.current.querySelectorAll<HTMLElement>("button:not([disabled])");
        const first = f[0];
        const last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    const onFs = () => setFs(!!document.fullscreenElement);
    document.addEventListener("keydown", onKey);
    document.addEventListener("fullscreenchange", onFs);
    return () => {
      document.body.style.overflow = prev;
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("fullscreenchange", onFs);
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    };
  }, [go, onClose]);

  const dist = (t: React.TouchList) => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);

  function onTouchStart(e: React.TouchEvent) {
    if (e.touches.length === 2) touch.current = { x: 0, y: 0, dist: dist(e.touches), zoom, t: Date.now() };
    else if (e.touches.length === 1) touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY, dist: 0, zoom, t: Date.now() };
  }
  function onTouchMove(e: React.TouchEvent) {
    const t = touch.current;
    if (t && e.touches.length === 2 && t.dist) setZ(t.zoom * (dist(e.touches) / t.dist));
  }
  function onTouchEnd(e: React.TouchEvent) {
    const t = touch.current;
    touch.current = null;
    if (!t || t.dist || e.changedTouches.length !== 1) return;
    const dx = e.changedTouches[0].clientX - t.x;
    const dy = e.changedTouches[0].clientY - t.y;
    if (Math.abs(dx) < 10 && Math.abs(dy) < 10) {
      const now = Date.now();
      if (now - lastTap.current < 300) setZoom((z) => (z > 1 ? 1 : 2.2));
      lastTap.current = now;
    } else if (zoom === 1 && Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) go(dx < 0 ? 1 : -1);
  }

  const cur = images[i];
  const btn = "flex h-11 min-w-11 items-center justify-center border border-white/25 px-3 text-sm text-white transition-colors hover:bg-white/10 disabled:opacity-30";

  return (
    <div ref={root} role="dialog" aria-modal="true" aria-label={`${title} — preview`} className="fixed inset-0 z-[90] flex flex-col bg-[#1a1916] page-enter">
      <div className="flex items-center justify-between gap-3 px-4 py-3 text-white md:px-6">
        <button ref={closeBtn} onClick={onClose} className={btn} aria-label="Close preview and return to product">
          ← <span className="ml-2 hidden sm:inline">Back to product</span>
        </button>
        <p className="min-w-0 truncate text-center text-sm text-white/80">
          <span className="serif text-lg text-white">{title}</span>
          <span className="ml-3 text-xs tracking-widest">{i + 1} / {images.length}</span>
        </p>
        <div className="flex gap-2">
          <button className={btn} onClick={() => setZ(zoom - 0.5)} disabled={zoom <= 1} aria-label="Zoom out">−</button>
          <button className={btn} onClick={() => setZ(zoom + 0.5)} disabled={zoom >= MAX_ZOOM} aria-label="Zoom in">+</button>
          {typeof document !== "undefined" && document.fullscreenEnabled && (
            <button
              className={`${btn} hidden sm:flex`}
              aria-label={fs ? "Exit full screen" : "Enter full screen"}
              onClick={() => (document.fullscreenElement ? document.exitFullscreen() : root.current?.requestFullscreen())}
            >
              {fs ? "Exit" : "Full screen"}
            </button>
          )}
        </div>
      </div>

      <div className="relative min-h-0 flex-1">
        <div
          ref={scroller}
          className={`absolute inset-0 overflow-auto ${zoom > 1 ? "cursor-zoom-out" : "cursor-zoom-in"}`}
          onTouchStart={onTouchStart}
          onTouchMove={onTouchMove}
          onTouchEnd={onTouchEnd}
          onDoubleClick={() => setZoom((z) => (z > 1 ? 1 : 2.2))}
        >
          <div className="flex min-h-full min-w-full items-center justify-center p-4 md:px-20">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              key={cur.url}
              src={cur.url}
              alt={cur.alt}
              draggable={false}
              className="page-enter select-none bg-white shadow-[0_10px_40px_rgba(0,0,0,0.35)]"
              style={zoom === 1 ? { maxHeight: "calc(100svh - 9.5rem)", maxWidth: "100%", objectFit: "contain" } : { width: `${zoom * 100}%`, maxWidth: "none", height: "auto" }}
            />
          </div>
        </div>
        {images.length > 1 && (
          <>
            <button onClick={() => go(-1)} aria-label="Previous page" className={`${btn} absolute left-2 top-1/2 hidden -translate-y-1/2 bg-black/30 md:flex`}>‹</button>
            <button onClick={() => go(1)} aria-label="Next page" className={`${btn} absolute right-2 top-1/2 hidden -translate-y-1/2 bg-black/30 md:flex`}>›</button>
          </>
        )}
      </div>

      {images.length > 1 && (
        <div className="flex items-center justify-center gap-2 overflow-x-auto px-4 py-3">
          {images.map((im, n) => (
            <button
              key={im.url}
              onClick={() => {
                setZoom(1);
                setI(n);
              }}
              aria-label={`Go to page ${n + 1}`}
              aria-current={n === i}
              className={`h-14 w-11 shrink-0 overflow-hidden border transition-opacity ${n === i ? "border-white opacity-100" : "border-transparent opacity-50 hover:opacity-90"}`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={im.url} alt="" className="h-full w-full object-cover" loading="lazy" />
            </button>
          ))}
        </div>
      )}
      <p className="pb-3 text-center text-xs text-white/50">Sample pages only · Pinch or double-tap to zoom · Swipe to browse</p>
    </div>
  );
}

export function ProductGallery({ images, title }: { images: Img[]; title: string }) {
  const [active, setActive] = useState(0);
  const [box, setBox] = useState<number | null>(null);

  useEffect(() => {
    const h = () => {
      const p = images.findIndex((i) => i.kind === "preview");
      setBox(p >= 0 ? p : 0);
    };
    window.addEventListener("rorn:preview", h);
    return () => window.removeEventListener("rorn:preview", h);
  }, [images]);

  if (images.length === 0) return <div className="aspect-[3/4] bg-cream" />;
  const cur = images[active];

  return (
    <div>
      <button
        onClick={() => setBox(active)}
        className="group relative block w-full cursor-zoom-in bg-cream outline-offset-4"
        aria-label={`Open ${cur.kind === "preview" ? "sample page" : "image"} in zoom viewer`}
      >
        <div className="zoom-frame aspect-[4/5] md:aspect-[3/4]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img key={cur.url} src={cur.url} alt={cur.alt} className={`page-enter h-full w-full ${cur.kind === "preview" ? "object-contain p-4" : "object-cover"}`} />
        </div>
        <span className="absolute bottom-3 right-3 bg-ivory/90 px-3 py-1.5 text-[0.7rem] uppercase tracking-[0.14em] text-ink">Zoom</span>
      </button>
      {images.length > 1 && (
        <ul className="mt-3 grid grid-cols-5 gap-2 sm:grid-cols-6" aria-label="Product images">
          {images.map((im, n) => (
            <li key={im.url}>
              <button
                onClick={() => setActive(n)}
                aria-label={`Show ${im.kind === "preview" ? "sample page" : "image"} ${n + 1}`}
                aria-current={n === active}
                className={`block aspect-[3/4] w-full overflow-hidden border bg-cream transition-[border-color,opacity] duration-300 ${n === active ? "border-ink" : "border-transparent opacity-70 hover:opacity-100"}`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={im.url} alt="" loading="lazy" className="h-full w-full object-cover" />
              </button>
            </li>
          ))}
        </ul>
      )}
      {box !== null && <Lightbox images={images} start={box} title={title} onClose={() => setBox(null)} />}
    </div>
  );
}

export function PreviewButton({ className = "btn btn-secondary" }: { className?: string }) {
  return (
    <button className={className} onClick={() => window.dispatchEvent(new Event("rorn:preview"))}>
      Preview Sample
    </button>
  );
}

/** A browsable row of sample pages. Click any page to open the zoom viewer. */
export function PreviewShelf({ images, title, columns = 3 }: { images: Img[]; title: string; columns?: 2 | 3 }) {
  const [open, setOpen] = useState<number | null>(null);
  return (
    <>
      <ul className={`grid grid-cols-2 gap-4 md:gap-6 ${columns === 3 ? "md:grid-cols-3" : ""}`}>
        {images.map((im, n) => (
          <li key={im.url} className={n % 2 === 1 ? "md:mt-12" : ""}>
            <button onClick={() => setOpen(n)} className="group block w-full text-left" aria-label={`Open sample page ${n + 1} of ${title}`}>
              <div className="zoom-frame border border-line bg-white">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={im.url} alt={im.alt} loading="lazy" className="aspect-[3/4] w-full object-cover" />
              </div>
              <span className="mt-2 block text-xs uppercase tracking-[0.14em] text-muted">Sample page {n + 1}</span>
            </button>
          </li>
        ))}
      </ul>
      {open !== null && <Lightbox images={images} start={open} title={title} onClose={() => setOpen(null)} />}
    </>
  );
}
