"use client";

import Link from "next/link";
import { useEffect } from "react";

/** The last resort: a bug or an outage that no screen handled itself. */
export default function ErrorPage({
  error,
  unstable_retry,
}: {
  error: Error & { digest?: string };
  unstable_retry: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center gap-4 px-6 text-center">
      <h1 className="text-2xl font-bold tracking-tight">Something went wrong</h1>
      <p className="text-sm text-neutral-400">It isn&apos;t you. Your results are safe.</p>
      <button
        type="button"
        onClick={() => unstable_retry()}
        className="rounded-lg bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-black transition hover:bg-emerald-400"
      >
        Try again
      </button>
      <Link href="/app" className="text-sm text-emerald-400 hover:underline">
        ← Home
      </Link>
      {error.digest && (
        <p className="text-xs text-neutral-600">Error code {error.digest}</p>
      )}
    </main>
  );
}
