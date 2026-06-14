"use client";

import { useSession } from "next-auth/react";

/** Returns the signed-in user's id, or null when logged out. */
export function useUserId(): string | null {
  const { data } = useSession();
  return data?.user?.id ?? null;
}
