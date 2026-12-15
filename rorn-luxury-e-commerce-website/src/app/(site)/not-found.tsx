import Link from "next/link";

export default function NotFound() {
  return (
    <div className="wrap py-28 text-center">
      <p className="eyebrow">404</p>
      <h1 className="display mt-4 text-6xl md:text-8xl">Page not found.</h1>
      <p className="mx-auto mt-5 max-w-md text-muted">The page you are looking for may have moved or no longer exists.</p>
      <Link href="/shop" className="btn btn-primary mt-10">Browse the shop</Link>
    </div>
  );
}
