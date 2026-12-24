"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { signIn } from "next-auth/react";
import { use, useState } from "react";

import { pageAfterLogin, withCallback } from "@/lib/after-login";

export default function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ callbackUrl?: string | string[] }>;
}) {
  const { callbackUrl } = use(searchParams);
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
    <main className="mx-auto flex min-h-screen max-w-sm flex-col justify-center gap-8 px-6 py-16">
      <div className="text-center">
        <div className="text-4xl">🃏</div>
        <h1 className="mt-2 text-2xl font-bold tracking-tight">Welcome back</h1>
        <p className="mt-1 text-sm text-neutral-400">Log in to your PokerNight.</p>
      </div>

      <form onSubmit={onSubmit} className="flex flex-col gap-3">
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
          placeholder="Password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="rounded-lg border border-neutral-800 bg-neutral-900 px-4 py-3 text-sm outline-none focus:border-neutral-600"
        />
        {error && <p className="text-sm text-red-400">{error}</p>}
        <button
          type="submit"
          disabled={loading}
          className="mt-1 rounded-lg bg-emerald-500 px-4 py-3 text-sm font-semibold text-black transition hover:bg-emerald-400 disabled:opacity-60"
        >
          {loading ? "Logging in…" : "Log in"}
        </button>
      </form>

      <div className="text-center text-sm text-neutral-400">
        No account?{" "}
        <Link href={withCallback("/signup", callbackUrl)} className="font-medium text-emerald-400 hover:underline">
          Sign up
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
