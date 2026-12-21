import Link from "next/link";

export default function NotFound() {
  return (
    <section className="space-y-3">
      <h1 className="text-3xl font-semibold">Page not found</h1>
      <Link className="text-primary underline focus-visible:outline-2" href="/">
        All markets
      </Link>
    </section>
  );
}
