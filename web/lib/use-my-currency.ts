"use client";

import { useApi } from "@/lib/use-api";

/** The signed-in user's preferred currency (from /auth/me), defaulting to ILS
 *  while it loads. Used by personal screens that aren't tied to a group. */
export function useMyCurrency(): string {
  const { data } = useApi<{ currency?: string }>("/auth/me");
  return data?.currency ?? "ILS";
}
