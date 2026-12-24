"use client";

import Link from "next/link";
import { useState } from "react";

import { LINK, PRIMARY, SECONDARY } from "@/lib/button";
import { EntryScreen } from "@/lib/entry-screen";
import { Field, INPUT } from "@/lib/field";
import { ErrorNote } from "@/lib/states";
import { useAction, useApiSend } from "@/lib/use-api";

export function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const send = useApiSend();
  const { run, busy, error } = useAction();

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    run(async () => {
      await send("POST", "/auth/password-reset", { email });
      setSent(true);
    });
  }

  if (sent) {
    return (
      <EntryScreen title="Look in your inbox">
        <div role="status" className="flex flex-col gap-3 text-muted">
          <p className="break-words">
            If <bdi className="text-ivory">{email}</bdi> has an account, a link to choose a new
            password is on its way. It works for one hour.
          </p>
          <p>Nothing there after a few minutes? Look in your spam folder, or check the address.</p>
        </div>
        <button type="button" onClick={() => setSent(false)} className={SECONDARY}>
          Try again
        </button>
        <BackToLogin />
      </EntryScreen>
    );
  }

  return (
    <EntryScreen title="Forgot your password?">
      <p className="-mt-3 text-muted">We&apos;ll email you a link to choose a new one.</p>
      <form onSubmit={onSubmit} className="flex flex-col gap-4">
        <Field label="Email">
          <input
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={INPUT}
          />
        </Field>
        {error && <ErrorNote>{error}</ErrorNote>}
        <button type="submit" disabled={busy} className={`${PRIMARY} mt-1`}>
          {busy ? "Sending…" : "Email me a link"}
        </button>
      </form>
      <BackToLogin />
    </EntryScreen>
  );
}

function BackToLogin() {
  return (
    <p className="text-center text-muted">
      Remembered it?{" "}
      <Link href="/login" className={LINK}>
        Log in
      </Link>
    </p>
  );
}
