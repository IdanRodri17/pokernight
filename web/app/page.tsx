import { ApiStatus } from "./api-status";

export default function Home() {
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center gap-8 px-6 py-16 text-center">
      <div className="flex flex-col items-center gap-3">
        <div className="text-5xl">🃏</div>
        <h1 className="text-4xl font-bold tracking-tight">PokerNight</h1>
        <p className="text-pretty text-neutral-400">
          Run the night, settle up in seconds, and keep the lifetime bragging
          rights.
        </p>
      </div>

      <span className="rounded-full border border-neutral-700 bg-neutral-900 px-3 py-1 text-xs font-medium text-neutral-400">
        Phase 0 · scaffold
      </span>

      <ApiStatus />

      <p className="text-xs text-neutral-600">
        Next up: auth, groups, and the money ledger.
      </p>
    </main>
  );
}
