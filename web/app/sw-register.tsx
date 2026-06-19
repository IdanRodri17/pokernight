"use client";

import { useEffect } from "react";

/** Registers the service worker once on the client (no-op if unsupported). */
export function ServiceWorkerRegister() {
  useEffect(() => {
    // Only in production — a dev service worker caches Turbopack chunks and
    // breaks HMR / serves stale code under `next dev`.
    if (process.env.NODE_ENV !== "production") return;
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {
        /* registration is best-effort */
      });
    }
  }, []);
  return null;
}
