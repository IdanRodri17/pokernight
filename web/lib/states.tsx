import Link from "next/link";

import type { ApiError } from "@/lib/use-api";

export function ErrorNote({ children }: { children: React.ReactNode }) {
  return (
    <p
      role="alert"
      className="rounded-lg border border-red-900/50 bg-red-950/20 px-4 py-3 text-sm text-red-300"
    >
      {children}
    </p>
  );
}

/** What a whole screen shows until its data is there: loading, not theirs, or an error. */
export function ScreenState({
  error,
  missing,
  back,
  onRetry,
}: {
  error: ApiError | undefined;
  missing: string; // shown for a 404, e.g. "This group doesn't exist."
  back: { href: string; label: string };
  onRetry: () => void;
}) {
  // A 401 is already on its way to the login page (see lib/api.ts).
  const loading = !error || error.status === 401;
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center gap-4 px-6 text-center">
      {loading ? (
        <p className="text-sm text-neutral-600">Loading…</p>
      ) : (
        <>
          <p className="text-neutral-400">{error.status === 404 ? missing : error.message}</p>
          {error.status !== 404 && (
            <button
              type="button"
              onClick={onRetry}
              className="rounded-lg border border-neutral-700 px-4 py-2.5 text-sm font-medium text-neutral-300 transition hover:bg-neutral-900"
            >
              Try again
            </button>
          )}
          <Link href={back.href} className="text-sm text-emerald-400 hover:underline">
            ← {back.label}
          </Link>
        </>
      )}
    </main>
  );
}
