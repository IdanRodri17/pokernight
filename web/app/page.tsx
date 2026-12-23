import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";

import { linkPreview } from "@/lib/link-preview";

import { ApiStatus } from "./api-status";

export async function generateMetadata(): Promise<Metadata> {
  await connection(); // the site's address is only known once it runs, not at build time
  return linkPreview(
    "PokerNight",
    "Run your home poker night: settle up in seconds and keep the lifetime bragging rights.",
  );
}

export default function Home() {
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center gap-8 px-6 py-16 text-center">
      <div className="flex flex-col items-center gap-3">
        <div className="text-5xl">🃏</div>
        <h1 className="text-4xl font-bold tracking-tight">PokerNight</h1>
        <p className="text-pretty text-neutral-400">
          Run the night, settle up in seconds, and keep the lifetime bragging
          rights.
        </p>
      </div>

      <div className="flex w-full flex-col gap-3">
        <Link
          href="/signup"
          className="rounded-lg bg-emerald-500 px-4 py-3 text-center text-sm font-semibold text-black transition hover:bg-emerald-400"
        >
          Get started
        </Link>
        <Link
          href="/login"
          className="rounded-lg border border-neutral-700 px-4 py-3 text-center text-sm font-medium text-neutral-300 transition hover:bg-neutral-900"
        >
          Log in
        </Link>
        <Link
          href="/winner"
          className="mt-1 text-center text-sm text-neutral-400 underline decoration-neutral-700 underline-offset-4 hover:text-white"
        >
          Just want to see who won? Try it without an account →
        </Link>
      </div>

      <ApiStatus />
    </main>
  );
}
