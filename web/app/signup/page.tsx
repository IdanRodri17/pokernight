"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { signIn } from "next-auth/react";
import { use, useState } from "react";

import { pageAfterLogin, withCallback } from "@/lib/after-login";
import { LINK, PRIMARY } from "@/lib/button";
import { EntryScreen } from "@/lib/entry-screen";
import { Field, INPUT } from "@/lib/field";
import { ErrorNote } from "@/lib/states";
import { useAction, useApiSend } from "@/lib/use-api";

export default function SignupPage({
  searchParams,
}: {
  searchParams: Promise<{ callbackUrl?: string | string[] }>;
}) {
  const { callbackUrl } = use(searchParams);
  const router = useRouter();
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const send = useApiSend();
  const { run, busy, error } = useAction();

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    run(async () => {
      await send("POST", "/auth/signup", { email, password, display_name: displayName });
      // Auto-login after signup.
      const signedIn = await signIn("credentials", { email, password, redirect: false });
      router.push(
        signedIn?.error
          ? withCallback("/login", callbackUrl)
          : pageAfterLogin(callbackUrl, window.location.origin),
      );
    });
  }

  return (
    <EntryScreen title="Take a seat">
      <form onSubmit={onSubmit} className="flex flex-col gap-4">
        <Field label="Your name">
          <input
            type="text"
            required
            maxLength={80}
            autoComplete="nickname"
            placeholder="What your friends call you"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            className={INPUT}
          />
        </Field>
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
        <Field label="Password" hint="At least 8 characters">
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
        <button type="submit" disabled={busy} className={`${PRIMARY} mt-1`}>
          {busy ? "Creating your account…" : "Sign up"}
        </button>
      </form>
      <p className="text-center text-muted">
        Already have an account?{" "}
        <Link href={withCallback("/login", callbackUrl)} className={LINK}>
          Log in
        </Link>
      </p>
    </EntryScreen>
  );
}
