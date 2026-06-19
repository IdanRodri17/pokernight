export default function OfflinePage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center gap-3 px-6 text-center">
      <div className="text-4xl">📡</div>
      <h1 className="text-xl font-bold tracking-tight">You&apos;re offline</h1>
      <p className="text-sm text-neutral-400">
        PokerNight needs a connection to load your games. Reconnect and try again.
      </p>
    </main>
  );
}
