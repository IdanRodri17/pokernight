"use client";

import Link from "next/link";
import { useState, useSyncExternalStore } from "react";

import { PRIMARY, SECONDARY } from "@/lib/button";
import { EntryScreen } from "@/lib/entry-screen";
import { Field, INPUT } from "@/lib/field";
import { ErrorNote } from "@/lib/states";
import { ApiError, errorMessage, useApiSend } from "@/lib/use-api";

function onHashChange(changed: () => void) {
  addEventListener("hashchange", changed);
  return () => removeEventListener("hashchange", changed);
}

/** The token stands behind the "#", which browsers keep to themselves: no server on the
 *  way writes it in a log. `undefined` while the page comes from the server. */
function useToken(): string | undefined {
  return useSyncExternalStore(
    onHashChange,
    () => location.hash.slice(1),
    () => undefined,
  );
}

export function ResetPassword() {
  const token = useToken();
  // Another link in the same tab starts over.
  return <NewPassword key={token} token={token} />;
}

function NewPassword({ token }: { token: string | undefined }) {
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [refused, setRefused] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const send = useApiSend();

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await send("POST", "/auth/password-reset/confirm", { token, password });
      setDone(true);
    } catch (err) {
      // With a dead link, trying again can't help. After any other error it can.
      if (err instanceof ApiError && err.status === 400) setRefused(err.message);
      else setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return (
      <EntryScreen title="You have a new password">
        <p role="status" className="-mt-3 text-muted">
          Every phone and computer that was logged in has to log in again, this one too.
        </p>
        <Link href="/login" className={PRIMARY}>
          Log in
        </Link>
      </EntryScreen>
    );
  }

  const missing = "Part of the link is missing. Open it from the email once more.";
  const problem = refused ?? (token === "" ? missing : null);
  if (problem) {
    return (
      <EntryScreen title="This link doesn't work">
        <ErrorNote>{problem}</ErrorNote>
        <Link href="/forgot-password" className={PRIMARY}>
          Get a new link
        </Link>
        <Link href="/login" className={SECONDARY}>
          Log in
        </Link>
      </EntryScreen>
    );
  }

  return (
    <EntryScreen title="Choose a new password">
      <form onSubmit={onSubmit} className="flex flex-col gap-4">
        <Field label="New password" hint="At least 8 characters">
          <input
            type="password"
            required
            minLength={8}
            maxLength={128}
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className={INPUT}
          />
        </Field>
        {error && <ErrorNote>{error}</ErrorNote>}
        <button type="submit" disabled={busy || !token} className={`${PRIMARY} mt-1`}>
          {busy ? "Saving…" : "Save the new password"}
        </button>
      </form>
    </EntryScreen>
  );
}
