"use client";

import { useApi } from "@/lib/use-api";

export type Me = {
  id: string;
  email: string;
  display_name: string;
  currency: string;
  /** Only looking around: the account is deleted after a day. */
  is_demo: boolean;
};

/** My own account, as the server knows it. The login only remembers the name I had
 *  when I signed in. */
export const useMe = () => useApi<Me>("/auth/me");
