"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { signIn } from "next-auth/react";
import { useState } from "react";

import { pageAfterLogin, withCallback } from "@/lib/after-login";
import { LINK, PRIMARY, QUIET } from "@/lib/button";
import { EntryScreen } from "@/lib/entry-screen";
import { Field, INPUT } from "@/lib/field";
import { ErrorNote } from "@/lib/states";

export function LoginForm({
  callbackUrl,
  canResetPassword,
}: {
  callbackUrl?: string | string[];
  canResetPassword: boolean;
}) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    const res = await signIn("credentials", { email, password, redirect: false });
    setLoading(false);
    if (res?.error) {
      setError(
        res.error !== "CredentialsSignin"
          ? "Couldn't reach the server. Try again."
          : res.code === "too_many_attempts"
            ? "Too many wrong passwords. Wait a few minutes and try again."
            : "Invalid email or password",
      );
      return;
    }
    router.push(pageAfterLogin(callbackUrl, window.location.origin));
  }

  return (
    <EntryScreen title="Welcome back">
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
        <Field label="Password">
          <input
            type="password"
            required
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className={INPUT}
          />
        </Field>
        {error && <ErrorNote>{error}</ErrorNote>}
        <button type="submit" disabled={loading} className={`${PRIMARY} mt-1`}>
          {loading ? "Logging in…" : "Log in"}
        </button>
        {canResetPassword && (
          <Link href="/forgot-password" className={`${QUIET} self-center`}>
            Forgot your password?
          </Link>
        )}
      </form>
      <p className="text-center text-muted">
        New here?{" "}
        <Link href={withCallback("/signup", callbackUrl)} className={LINK}>
          Sign up
        </Link>
      </p>
    </EntryScreen>
  );
}
