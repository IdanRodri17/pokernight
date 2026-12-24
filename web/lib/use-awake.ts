"use client";

import { useEffect } from "react";

/** Keeps the screen from going dark, on phones that let an app ask for that. */
export function useAwake(on: boolean) {
  useEffect(() => {
    if (!on || !("wakeLock" in navigator)) return;
    let lock: WakeLockSentinel | undefined;
    let done = false;

    // The phone takes it back whenever the app is not in front, so ask again after that.
    async function ask() {
      if (document.visibilityState !== "visible") return;
      try {
        const granted = await navigator.wakeLock.request("screen");
        if (done) void granted.release();
        else lock = granted;
      } catch {
        // Low on battery. The clock is right again when the screen comes back on.
      }
    }

    void ask();
    document.addEventListener("visibilitychange", ask);
    return () => {
      done = true;
      document.removeEventListener("visibilitychange", ask);
      void lock?.release();
    };
  }, [on]);
}
