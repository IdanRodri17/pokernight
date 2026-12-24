import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center gap-4 px-6 text-center">
      <div className="text-4xl">🃏</div>
      <h1 className="text-2xl font-bold tracking-tight">This page doesn&apos;t exist</h1>
      <p className="text-sm text-neutral-400">The link may be old, or mistyped.</p>
      <Link href="/" className="text-sm text-emerald-400 hover:underline">
        Back to PokerNight
      </Link>
    </main>
  );
}
