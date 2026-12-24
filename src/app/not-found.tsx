import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto grid max-w-xl place-items-center gap-5 px-4 py-32 text-center">
      <h1 className="font-display text-5xl">This piece isn&apos;t on the rail.</h1>
      <p className="text-ink-muted">It may have sold out or moved to another address.</p>
      <Link href="/#collection" className="btn bg-sage text-paper hover:bg-ink">
        See the collection
      </Link>
    </div>
  );
}
