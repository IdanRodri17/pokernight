"use client";

import { useRouter } from "next/navigation";
import { getSession, signIn } from "next-auth/react";

import { ON_CLOTH } from "@/lib/button";
import { ErrorNote } from "@/lib/states";
import { ApiError, apiRequest, useAction, useApiSend } from "@/lib/use-api";

/** Is this browser logged in, and does the API still accept it? The token goes in by hand,
 *  because apiFetch would send people whose old demo is gone to the login page. */
async function stillLoggedIn(): Promise<boolean> {
  const token = (await getSession())?.accessToken;
  if (!token) return false;
  try {
    await apiRequest("/auth/me", undefined, { headers: { Authorization: `Bearer ${token}` } });
    return true;
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) return false;
    throw err;
  }
}

/** Into a full table with one tap, without signing up. */
export function LookAround() {
  const router = useRouter();
  const send = useApiSend();
  const { run, busy, error } = useAction();

  function start() {
    run(async () => {
      // Never swap somebody's own account, or the demo they already have, for a new demo.
      if (!(await stillLoggedIn())) {
        const login = await send<{ email: string; password: string }>("POST", "/demo");
        const signedIn = await signIn("credentials", { ...login, redirect: false });
        if (signedIn?.error) throw new Error("Couldn't open the demo. Try again.");
      }
      router.push("/app");
    });
  }

  return (
    <>
      <button
        type="button"
        onClick={start}
        disabled={busy}
        className={`${ON_CLOTH} min-h-13 text-base`}
      >
        {busy ? "Setting the table…" : "Look around first"}
      </button>
      {error && (
        <div className="rounded-2xl bg-room sm:order-last sm:basis-full">
          <ErrorNote>{error}</ErrorNote>
        </div>
      )}
    </>
  );
}
