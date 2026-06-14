import { auth } from "@/auth";

import { SignOutButton } from "./sign-out-button";

export default async function AppHome() {
  const session = await auth();
  const name = session?.user?.name;

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center gap-6 px-6 py-16 text-center">
      <div className="text-4xl">🃏</div>
      <h1 className="text-3xl font-bold tracking-tight">
        Welcome{name ? `, ${name}` : ""} 🎉
      </h1>
      <p className="text-pretty text-neutral-400">
        You&apos;re signed in. This is the protected app shell — groups, the money
        ledger, and your bankroll arrive in the next phases.
      </p>
      <SignOutButton />
    </main>
  );
}
