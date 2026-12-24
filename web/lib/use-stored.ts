"use client";

import { useCallback, useMemo, useSyncExternalStore } from "react";

/** Tells this tab about a change; the browser itself only tells the others. */
const CHANGED = "pn-stored";

function subscribe(onChange: () => void) {
  addEventListener("storage", onChange);
  addEventListener(CHANGED, onChange);
  return () => {
    removeEventListener("storage", onChange);
    removeEventListener(CHANGED, onChange);
  };
}

/**
 * Something this phone remembers, also after the app was closed. It is `null` when there is
 * nothing, and `undefined` while the page comes from the server, which can't know.
 */
export function useStored<T>(key: string): [T | null | undefined, (value: T | null) => void] {
  const text = useSyncExternalStore(
    subscribe,
    () => localStorage.getItem(key),
    () => undefined,
  );
  const value = useMemo(() => (text ? (JSON.parse(text) as T) : (text as null | undefined)), [text]);
  const store = useCallback(
    (next: T | null) => {
      if (next === null) localStorage.removeItem(key);
      else localStorage.setItem(key, JSON.stringify(next));
      dispatchEvent(new Event(CHANGED));
    },
    [key],
  );
  return [value, store];
}
