import { auth } from "@/auth";

import { Groups } from "./groups";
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

      <div>
        <h1 className="text-2xl font-bold tracking-tight">🃏 PokerNight</h1>
        <p className="text-sm text-neutral-400">Your home game, organized.</p>
      </div>

      <Groups />
    </main>
  );
}
