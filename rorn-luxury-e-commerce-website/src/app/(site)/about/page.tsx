import Link from "next/link";
import { getSettings } from "@/lib/settings";

export const metadata = {
  title: "About",
  description: "Rorn is a collection of thoughtfully designed digital resources created to make learning and everyday tasks simpler.",
};

export default async function AboutPage() {
  const s = await getSettings();
  const paras = s.aboutBody.split(/\n{2,}/).filter(Boolean);
  return (
    <>
      <section className="wrap grid gap-10 pt-12 md:grid-cols-12 md:gap-8 md:pt-20">
        <div className="md:col-span-6">
          <p className="eyebrow reveal">About</p>
          <h1 className="display reveal mt-5 text-6xl sm:text-7xl md:text-[6.5rem]" style={{ "--d": "80ms" } as React.CSSProperties}>{s.aboutHeading}</h1>
          <div className="reveal mt-10 space-y-5 text-lg text-[#3d3b36]" style={{ "--d": "200ms" } as React.CSSProperties}>
            {paras.map((p, i) => <p key={i} className={i === 0 ? "serif text-[1.7rem] leading-snug" : "max-w-prose text-base"}>{p}</p>)}
          </div>
        </div>
        <div className="reveal md:col-span-5 md:col-start-8 md:mt-24" style={{ "--d": "250ms" } as React.CSSProperties}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/images/about.jpg" alt="A quiet desk by a window with an open notebook, a pencil and a cup" className="aspect-[4/5] w-full bg-cream object-cover" />
        </div>
      </section>

      <section className="wrap mt-28 grid gap-10 border-t border-line pt-14 md:mt-40 md:grid-cols-12">
        <h2 className="eyebrow md:col-span-3">Our philosophy</h2>
        <p className="serif text-3xl leading-snug md:col-span-8 md:text-5xl md:leading-[1.15]">{s.aboutPhilosophy}</p>
      </section>

      <section className="wrap mt-24 md:mt-32">
        <h2 className="eyebrow mb-10">Design principles</h2>
        <div className="grid border-t border-line md:grid-cols-3">
          {s.designPrinciples.map((d, n) => (
            <div key={d.title} className={`border-b border-line py-10 md:border-b-0 ${n > 0 ? "md:border-l md:pl-10" : ""} ${n < s.designPrinciples.length - 1 ? "md:pr-10" : ""}`}>
              <h3 className="serif text-3xl">{d.title}</h3>
              <p className="mt-3 max-w-xs text-muted">{d.text}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="wrap mt-24 grid gap-10 md:mt-32 md:grid-cols-12">
        <h2 className="eyebrow md:col-span-3">Our commitment to quality</h2>
        <div className="md:col-span-6">
          <p className="text-lg text-[#3d3b36]">{s.aboutQuality}</p>
          <div className="mt-10 flex flex-wrap items-center gap-x-8 gap-y-4">
            <Link href="/shop" className="btn btn-primary">Explore the Collection</Link>
            <Link href="/contact" className="link-quiet">Get in touch</Link>
          </div>
        </div>
      </section>
    </>
  );
}
