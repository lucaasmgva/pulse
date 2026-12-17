import Link from "next/link";
export default function Missing() {
  return (
    <section>
      <h1 className="text-3xl font-semibold">Demo market not found</h1>
      <Link
        tabIndex={0}
        className="text-primary underline focus-visible:outline-2"
        href="/"
      >
        All markets
      </Link>
    </section>
  );
}
