"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { signIn } from "next-auth/react";
import { use, useState } from "react";

import { pageAfterLogin, withCallback } from "@/lib/after-login";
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
    <main className="mx-auto flex min-h-screen max-w-sm flex-col justify-center gap-8 px-6 py-16">
      <div className="text-center">
        <div className="text-4xl">🃏</div>
        <h1 className="mt-2 text-2xl font-bold tracking-tight">Create your account</h1>
        <p className="mt-1 text-sm text-neutral-400">Start tracking your poker nights.</p>
      </div>

      <form onSubmit={onSubmit} className="flex flex-col gap-3">
        <input
          type="text"
          required
          placeholder="Display name"
          value={displayName}
          onChange={(e) => setDisplayName(e.target.value)}
          className="rounded-lg border border-neutral-800 bg-neutral-900 px-4 py-3 text-sm outline-none focus:border-neutral-600"
        />
        <input
          type="email"
          required
          placeholder="Email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="rounded-lg border border-neutral-800 bg-neutral-900 px-4 py-3 text-sm outline-none focus:border-neutral-600"
        />
        <input
          type="password"
          required
          minLength={8}
          maxLength={128}
          placeholder="Password (min 8 chars)"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="rounded-lg border border-neutral-800 bg-neutral-900 px-4 py-3 text-sm outline-none focus:border-neutral-600"
        />
        {error && <p className="text-sm text-red-400">{error}</p>}
        <button
          type="submit"
          disabled={busy}
          className="mt-1 rounded-lg bg-emerald-500 px-4 py-3 text-sm font-semibold text-black transition hover:bg-emerald-400 disabled:opacity-60"
        >
          {busy ? "Creating account…" : "Sign up"}
        </button>
      </form>

      <div className="text-center text-sm text-neutral-400">
        Already have an account?{" "}
        <Link href={withCallback("/login", callbackUrl)} className="font-medium text-emerald-400 hover:underline">
          Log in
        </Link>
      </div>

      <Link
        href="/winner"
        className="text-center text-sm text-neutral-300 underline decoration-neutral-700 underline-offset-4 hover:text-white"
      >
        Just want to see who won? Try it without an account →
      </Link>
    </main>
  );
}
