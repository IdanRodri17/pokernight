import Link from "next/link";

import { auth } from "@/auth";
import { FELT_SOFT } from "@/lib/felt";

import { Groups } from "./groups";
import { InstallPrompt } from "../install-prompt";
import { SignOutButton } from "./sign-out-button";

export default async function AppHome() {
  const session = await auth();
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col gap-6 px-6 py-10">
      <header className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs text-neutral-500">Signed in as</p>
          <p className="truncate font-semibold">
            {session?.user?.name ?? session?.user?.email}
          </p>
        </div>
        <SignOutButton />
      </header>

      <div className="rounded-xl border border-emerald-900/30 p-5" style={{ background: FELT_SOFT }}>
        <h1 className="text-2xl font-bold tracking-tight">🃏 PokerNight</h1>
        <p className="text-sm text-neutral-400">Your home game, organized.</p>
      </div>

      <InstallPrompt />

      <Link
        href="/app/bankroll"
        className="flex items-center justify-between rounded-lg border border-neutral-800 bg-neutral-900/60 px-4 py-3 transition hover:border-neutral-700"
      >
        <span className="font-medium">📈 My Bankroll</span>
        <span className="text-xs text-neutral-500">your lifetime results →</span>
      </Link>

      <Link
        href="/app/me/media"
        className="flex items-center justify-between rounded-lg border border-neutral-800 bg-neutral-900/60 px-4 py-3 transition hover:border-neutral-700"
      >
        <span className="font-medium">🖼️ My hands</span>
        <span className="text-xs text-neutral-500">your personal hand folder →</span>
      </Link>

      <Link
        href="/app/odds"
        className="flex items-center justify-between rounded-lg border border-neutral-800 bg-neutral-900/60 px-4 py-3 transition hover:border-neutral-700"
      >
        <span className="font-medium">🎲 Odds calculator</span>
        <span className="text-xs text-neutral-500">who&apos;s ahead, and by how much →</span>
      </Link>

      <Link
        href="/app/me/settings"
        className="flex items-center justify-between rounded-lg border border-neutral-800 bg-neutral-900/60 px-4 py-3 transition hover:border-neutral-700"
      >
        <span className="font-medium">⚙️ Settings</span>
        <span className="text-xs text-neutral-500">currency & profile →</span>
      </Link>

      <Groups />
    </main>
  );
}
