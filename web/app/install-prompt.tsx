"use client";

import { useEffect, useState } from "react";

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

const IOS_DISMISS_KEY = "pn-ios-install-dismissed";

// The iOS share glyph (square with an up-arrow) — iOS users tap this in Safari.
function ShareGlyph() {
  return (
    <svg viewBox="0 0 24 24" width="14" height="14" fill="none" aria-hidden className="inline -translate-y-px">
      <path d="M12 3v12M12 3l-3.5 3.5M12 3l3.5 3.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M6 10H5a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7a2 2 0 0 0-2-2h-1" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

/** PWA install affordance.
 *  - Android/Chrome fire `beforeinstallprompt` → we show a one-tap Install button.
 *  - iOS Safari fires nothing, so we show a manual "Add to Home Screen" hint
 *    (dismissible, remembered) when not already running as an installed app. */
export function InstallPrompt() {
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);
  const [iosHint, setIosHint] = useState(false);

  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setDeferred(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      setDeferred(null);
      setIosHint(false);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);

    const ua = window.navigator.userAgent.toLowerCase();
    const isIOS = /iphone|ipad|ipod/.test(ua);
    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (window.navigator as { standalone?: boolean }).standalone === true;
    const dismissed = localStorage.getItem(IOS_DISMISS_KEY) === "1";
    if (isIOS && !standalone && !dismissed) setIosHint(true);

    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  if (deferred) {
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

  if (iosHint) {
    return (
      <div className="flex items-center justify-between gap-3 rounded-lg border border-emerald-700/50 bg-emerald-500/10 px-4 py-3">
        <span className="text-sm text-emerald-200">
          📲 Install PokerNight — tap <ShareGlyph /> then{" "}
          <span className="font-medium">Add to Home Screen</span>.
        </span>
        <button
          onClick={() => {
            localStorage.setItem(IOS_DISMISS_KEY, "1");
            setIosHint(false);
          }}
          aria-label="Dismiss"
          className="shrink-0 text-emerald-300/60 transition hover:text-emerald-200"
        >
          ✕
        </button>
      </div>
    );
  }

  return null;
}
