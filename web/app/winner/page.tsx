import Link from "next/link";

// Public, no-auth route. The real guest winner identifier (reusing the
// PokerVision detection service) is built next — this is the placeholder so the
// "see who won without an account" link works end to end.
export default function WinnerPage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center gap-6 px-6 py-16 text-center">
      <div className="text-5xl">🃏</div>
      <h1 className="text-2xl font-bold tracking-tight">Who won?</h1>
      <p className="text-pretty text-neutral-400">
        Snap the table and we&apos;ll read the cards and call the winner — no
        account needed. (Coming next.)
      </p>
      <div className="flex gap-3">
        <Link
          href="/signup"
          className="rounded-lg bg-emerald-500 px-5 py-2.5 text-sm font-semibold text-black transition hover:bg-emerald-400"
        >
          Sign up to save hands
        </Link>
        <Link
          href="/"
          className="rounded-lg border border-neutral-700 px-5 py-2.5 text-sm font-medium text-neutral-300 transition hover:bg-neutral-900"
        >
          Home
        </Link>
      </div>
    </main>
  );
}
