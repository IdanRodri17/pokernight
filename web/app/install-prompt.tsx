"use client";

import { useEffect, useState } from "react";

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

/** Shows a custom "Install" button when the browser offers PWA install
 *  (Chrome/Edge/Android). iOS users install via Share → Add to Home Screen. */
export function InstallPrompt() {
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);

  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setDeferred(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => setDeferred(null);
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  if (!deferred) return null;

  return (
    <button
      onClick={async () => {
        await deferred.prompt();
        setDeferred(null);
      }}
      className="flex items-center justify-between rounded-lg border border-emerald-700/50 bg-emerald-500/10 px-4 py-3 text-left transition hover:border-emerald-600"
    >
      <span className="font-medium text-emerald-200">📲 Install PokerNight</span>
      <span className="text-xs text-emerald-300/70">add to your home screen →</span>
    </button>
  );
}
