"use client";

import { useEffect, useState, useSyncExternalStore } from "react";

import { ICON, SMALL } from "@/lib/button";
import { Logo } from "@/lib/chip";
import { Icon } from "@/lib/icons";

/** What Chrome sends when the app can be installed. TypeScript doesn't know it. */
type InstallEvent = Event & { prompt: () => Promise<unknown> };

const DISMISSED = "pn-ios-install-dismissed";

/** An iPhone sends nothing: people have to add the app by hand, and may not know how. */
function needsIosHint(): boolean {
  const installed =
    matchMedia("(display-mode: standalone)").matches ||
    (navigator as { standalone?: boolean }).standalone === true;
  return (
    /iphone|ipad|ipod/i.test(navigator.userAgent) &&
    !installed &&
    localStorage.getItem(DISMISSED) !== "1"
  );
}

const neverChanges = () => () => {};

/** Offers to put the app on the home screen, where the phone allows it. */
export function InstallPrompt() {
  const [installEvent, setInstallEvent] = useState<InstallEvent | null>(null);
  const iosHint = useSyncExternalStore(neverChanges, needsIosHint, () => false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    const keep = (e: Event) => {
      e.preventDefault(); // no banner of the browser's own
      setInstallEvent(e as InstallEvent);
    };
    const done = () => setInstallEvent(null);
    window.addEventListener("beforeinstallprompt", keep);
    window.addEventListener("appinstalled", done);
    return () => {
      window.removeEventListener("beforeinstallprompt", keep);
      window.removeEventListener("appinstalled", done);
    };
  }, []);

  if (installEvent) {
    return (
      <Hint
        action={
          <button
            type="button"
            onClick={async () => {
              await installEvent.prompt();
              setInstallEvent(null); // it can only be used once
            }}
            className={SMALL}
          >
            Install
          </button>
        }
      >
        Keep PokerNight on your home screen, ready for the next night.
      </Hint>
    );
  }

  if (iosHint && !dismissed) {
    return (
      <Hint
        action={
          <button
            type="button"
            onClick={() => {
              localStorage.setItem(DISMISSED, "1");
              setDismissed(true);
            }}
            aria-label="Don't show this again"
            className={`${ICON} -mr-2 text-muted`}
          >
            <Icon name="close" size={20} />
          </button>
        }
      >
        Keep PokerNight on your home screen: tap{" "}
        <Icon name="share" size={18} className="inline -translate-y-0.5" />
        <span className="sr-only">Share</span>, then <b>Add to Home Screen</b>.
      </Hint>
    );
  }

  return null;
}

function Hint({ children, action }: { children: React.ReactNode; action: React.ReactNode }) {
  return (
    <aside className="flex items-center gap-3.5 rounded-3xl bg-panel p-4 text-[15px]">
      <Logo size={40} />
      <p className="min-w-0 flex-1 text-pretty">{children}</p>
      {action}
    </aside>
  );
}
