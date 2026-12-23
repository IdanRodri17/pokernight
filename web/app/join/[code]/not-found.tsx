import Link from "next/link";

export default function InviteNotFound() {
  return (
    <main className="mx-auto flex min-h-screen max-w-sm flex-col items-center justify-center gap-4 px-6 text-center">
      <div className="text-4xl">🃏</div>
      <h1 className="text-2xl font-bold tracking-tight">This invite no longer works</h1>
      <p className="text-sm text-neutral-400">
        The host may have replaced it. Ask them for a new link.
      </p>
      <Link href="/" className="text-sm text-emerald-400 hover:underline">
        What is PokerNight?
      </Link>
    </main>
  );
}
