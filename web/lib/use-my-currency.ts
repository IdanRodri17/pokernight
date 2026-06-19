"use client";

import { useEffect, useState } from "react";
import { useSession } from "next-auth/react";

import { apiFetch } from "@/lib/api";

/** The signed-in user's preferred currency (from /auth/me), defaulting to ILS
 *  while it loads. Used by personal screens that aren't tied to a group. */
export function useMyCurrency(): string {
  const { data } = useSession();
  const token = data?.accessToken;
  const [currency, setCurrency] = useState("ILS");

  useEffect(() => {
    if (!token) return;
    let active = true;
    apiFetch("/auth/me", token).then(async (res) => {
      if (!active || !res.ok) return;
      const u = await res.json().catch(() => null);
      if (u?.currency) setCurrency(u.currency);
    });
    return () => {
      active = false;
    };
  }, [token]);

  return currency;
}
