"use client";

import Link from "next/link";
import { useState } from "react";

import { apiError } from "@/lib/api-error";
import { CardEditor } from "@/lib/card-editor";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";
const MAX_BYTES = 10 * 1024 * 1024;

type Player = {
  name: string;
  hole_cards: string[];
  hand_description: string | null;
};

type Result = {
  players: Player[];
  community_cards: string[];
  winner_name: string | null;
  winning_hand: string | null;
  tie: boolean;
  photo_quality: { ok: boolean; reasons: string[] } | null;
};

type Phase = "idle" | "loading" | "result" | "error";

function replaceAt(arr: string[], i: number, value: string): string[] {
  return arr.map((c, idx) => (idx === i ? value : c));
}

export default function WinnerPage() {
  const [phase, setPhase] = useState<Phase>("idle");
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<Result | null>(null);

  // Editable copies for the correction flow.
  const [p1, setP1] = useState<string[]>([]);
  const [p2, setP2] = useState<string[]>([]);
  const [community, setCommunity] = useState<string[]>([]);
  const [reevaluating, setReevaluating] = useState(false);
  const [showModal, setShowModal] = useState(false);

  function applyResult(r: Result) {
    setResult(r);
    setP1(r.players[0]?.hole_cards ?? []);
    setP2(r.players[1]?.hole_cards ?? []);
    setCommunity(r.community_cards ?? []);
    setPhase("result");
    setShowModal(true);
  }

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setError("Please choose an image file.");
      setPhase("error");
      return;
    }
    if (file.size > MAX_BYTES) {
      setError("That image is too large (max 10 MB).");
      setPhase("error");
      return;
    }
    setPhase("loading");
    setError(null);
    const fd = new FormData();
    fd.append("file", file);
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 100_000);
    try {
      const res = await fetch(`${API_URL}/public/winner`, {
        method: "POST",
        body: fd,
        signal: ctrl.signal,
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        throw new Error(apiError(d, `Server error (${res.status})`));
      }
      applyResult(await res.json());
    } catch (err) {
      const msg =
        err instanceof DOMException && err.name === "AbortError"
          ? "That took too long — the card reader may be waking up. Try again."
          : err instanceof Error
            ? err.message
            : "Something went wrong";
      setError(msg);
      setPhase("error");
    } finally {
      clearTimeout(timer);
    }
  }

  const isHeadsUp = !result || result.players.length === 2;
  const canReevaluate =
    p1.length === 2 &&
    p2.length === 2 &&
    community.length >= 3 &&
    community.length <= 5;

  async function reevaluate() {
    setReevaluating(true);
    setError(null);
    try {
      const res = await fetch(`${API_URL}/public/evaluate-winner`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          player1_cards: p1,
          community_cards: community,
          player2_cards: p2,
        }),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        throw new Error(apiError(d, `Server error (${res.status})`));
      }
      setResult(await res.json());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Re-evaluation failed");
    } finally {
      setReevaluating(false);
    }
  }

  function reset() {
    setPhase("idle");
    setResult(null);
    setError(null);
    setP1([]);
    setP2([]);
    setCommunity([]);
    setShowModal(false);
  }

  function row(label: string, cards: string[], setCards: (c: string[]) => void) {
    return (
      <div className="flex flex-wrap items-center gap-2">
        <span className="w-24 shrink-0 text-sm text-neutral-400">{label}</span>
        {cards.length === 0 && <span className="text-sm text-neutral-600">—</span>}
        {cards.map((c, i) => (
          <CardEditor
            key={i}
            card={c}
            onChange={(v) => setCards(replaceAt(cards, i, v))}
          />
        ))}
      </div>
    );
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col items-center gap-6 px-6 py-12 text-center">
      <div>
        <div className="text-5xl">🃏</div>
        <h1 className="mt-2 text-2xl font-bold tracking-tight">Who won?</h1>
        <p className="mt-1 text-sm text-neutral-400">
          Snap the table — we&apos;ll read the cards and call the winner. No account
          needed.
        </p>
      </div>

      {phase === "idle" && (
        <label className="cursor-pointer rounded-lg bg-emerald-500 px-6 py-3 text-sm font-semibold text-black transition hover:bg-emerald-400">
          <input
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden"
            onChange={onFile}
          />
          Take / upload a photo
        </label>
      )}

      {phase === "loading" && (
        <div className="flex flex-col items-center gap-3 py-8">
          <div className="h-10 w-10 animate-spin rounded-full border-4 border-emerald-400 border-t-transparent" />
          <p className="text-sm text-neutral-400">
            Reading the table… the first read can take ~30s while the model wakes up.
          </p>
        </div>
      )}

      {phase === "error" && (
        <div className="flex flex-col items-center gap-3">
          <p className="text-sm text-red-400">{error}</p>
          <button
            onClick={reset}
            className="rounded-lg border border-neutral-700 px-5 py-2.5 text-sm font-medium text-neutral-300 transition hover:bg-neutral-900"
          >
            Try again
          </button>
        </div>
      )}

      {phase === "result" && result && (
        <div className="flex w-full flex-col gap-5">
          {result.photo_quality && result.photo_quality.ok === false && (
            <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-left text-sm text-amber-200">
              This photo was hard to read, so the cards below may be off — fix any
              wrong ones, or try a clearer photo.
              {result.photo_quality.reasons?.length ? (
                <ul className="mt-2 list-disc pl-5 text-amber-200/80">
                  {result.photo_quality.reasons.map((r, i) => (
                    <li key={i}>{r}</li>
                  ))}
                </ul>
              ) : null}
            </div>
          )}

          <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-5">
            {result.tie ? (
              <p className="text-lg font-bold text-emerald-200">It&apos;s a tie!</p>
            ) : result.winner_name ? (
              <p className="text-lg font-bold text-emerald-200">
                🏆 {result.winner_name} wins
                {result.winning_hand ? (
                  <span className="block text-sm font-normal text-emerald-300/80">
                    {result.winning_hand}
                  </span>
                ) : null}
              </p>
            ) : (
              <p className="text-sm text-neutral-300">No winner determined.</p>
            )}
          </div>

          <div className="flex flex-col gap-3 rounded-xl border border-neutral-800 bg-neutral-900/40 p-4">
            {row(result.players[0]?.name ?? "Player 1", p1, setP1)}
            {row("Community", community, setCommunity)}
            {row(result.players[1]?.name ?? "Player 2", p2, setP2)}
            {isHeadsUp ? (
              <p className="text-left text-xs text-neutral-500">
                Misread card? Fix it above, then re-evaluate.
              </p>
            ) : (
              <p className="text-left text-xs text-amber-300/80">
                We detected {result.players.length} players — re-evaluation
                currently supports heads-up (2 players) only.
              </p>
            )}
          </div>

          <div className="flex gap-3">
            <button
              onClick={reevaluate}
              disabled={!canReevaluate || reevaluating}
              className="flex-1 rounded-lg bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-black transition hover:bg-emerald-400 disabled:opacity-50"
            >
              {reevaluating ? "Re-evaluating…" : "Re-evaluate"}
            </button>
            <button
              onClick={reset}
              className="flex-1 rounded-lg border border-neutral-700 px-4 py-2.5 text-sm font-medium text-neutral-300 transition hover:bg-neutral-900"
            >
              New photo
            </button>
          </div>
          {error && <p className="text-sm text-red-400">{error}</p>}
        </div>
      )}

      <Link
        href="/"
        className="mt-2 text-sm text-neutral-500 underline decoration-neutral-700 underline-offset-4 hover:text-neutral-300"
      >
        ← Back home
      </Link>

      {showModal && phase === "result" && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-4 sm:items-center"
          onClick={() => setShowModal(false)}
        >
          <div
            className="w-full max-w-sm rounded-2xl border border-neutral-800 bg-neutral-900 p-6 text-center"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="text-3xl">🃏</div>
            <h3 className="mt-2 text-lg font-bold">Want to keep this hand?</h3>
            <p className="mt-1 text-sm text-neutral-400">
              Sign up to save it and track your games.
            </p>
            <div className="mt-4 flex flex-col gap-2">
              <Link
                href="/signup"
                className="rounded-lg bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-black transition hover:bg-emerald-400"
              >
                Sign up free
              </Link>
              <button
                onClick={() => setShowModal(false)}
                className="text-sm text-neutral-400 transition hover:text-white"
              >
                Maybe later
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
