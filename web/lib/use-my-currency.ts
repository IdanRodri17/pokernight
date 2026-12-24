"use client";

import { useMe } from "@/lib/use-me";

/** The signed-in user's preferred currency, defaulting to ILS while it loads. Used by
 *  personal screens that don't belong to a table. */
export function useMyCurrency(): string {
  return useMe().data?.currency ?? "ILS";
}
