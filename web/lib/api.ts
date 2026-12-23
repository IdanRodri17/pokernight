import { signOut } from "next-auth/react";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

/** Sign out and load `page` from scratch, so nothing of theirs stays in memory. */
export async function leave(page: string) {
  // Auth.js's own redirect has sent people to the server's internal address.
  await signOut({ redirect: false });
  window.location.assign(page);
}

let ending = false;

/** The API stopped accepting our token: it ran out, or the account is gone. End the
 *  web session too and ask for a fresh login, once for all requests that failed. */
function endSession() {
  if (ending) return;
  ending = true;
  const page = window.location.pathname + window.location.search;
  leave(`/login?callbackUrl=${encodeURIComponent(page)}`).catch(() => {
    ending = false;
  });
}

/** Fetch the PokerNight API with the caller's bearer token attached. */
export async function apiFetch(
  path: string,
  token: string | undefined,
  options: RequestInit = {},
): Promise<Response> {
  const headers: Record<string, string> = {
    ...(options.headers as Record<string, string> | undefined),
  };
  // An uploaded file (FormData) gets its own content type from the browser.
  if (typeof options.body === "string") headers["Content-Type"] = "application/json";
  if (token) headers["Authorization"] = `Bearer ${token}`;
  const res = await fetch(`${API_URL}${path}`, { ...options, headers });
  if (res.status === 401 && token) endSession();
  return res;
}
