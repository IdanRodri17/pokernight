"use client";

import { leave } from "@/lib/api";
import { useAction } from "@/lib/use-api";

export function SignOutButton() {
  const { run, busy, error } = useAction();
  return (
    <button
      onClick={() => run(() => leave("/login"))}
      disabled={busy}
      className="shrink-0 rounded-lg border border-neutral-700 px-5 py-2.5 text-sm font-medium text-neutral-300 transition hover:bg-neutral-900 disabled:opacity-50"
    >
      {error ? "Try again" : "Sign out"}
    </button>
  );
}
