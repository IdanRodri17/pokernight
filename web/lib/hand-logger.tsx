"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { useCallback, useEffect, useState } from "react";

import { apiError } from "@/lib/api-error";
import { apiFetch } from "@/lib/api";
import { CardEditor, PlayingCard } from "@/lib/card-editor";
import { FELT, FELT_INSET, RAIL, WINNER_SEAT } from "@/lib/felt";
import { toMinor } from "@/lib/money";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

const TAGS = [
  { key: "bad_beat", label: "Bad beat" },
  { key: "hero_call", label: "Hero call" },
  { key: "bluff", label: "Bluff" },
];

type DetectPlayer = {
  name: string | null;
  hole_cards: string[];
  won: boolean;
  hand_description: string | null;
};
type DetectResult = {
  board: string[];
  players: DetectPlayer[];
  winning_hand: string | null;
  tie: boolean;
  quality: { ok: boolean; reasons: string[]; cards_detected: number };
};
type EvalResult = {
  winning_hand: string | null;
  tie: boolean;
  players: { name: string | null; hand_description: string | null; won: boolean }[];
};
type Player = {
  name: string;
  hole_cards: string[];
  won: boolean;
  hand_description: string | null;
};
type Phase = "idle" | "loading" | "confirm" | "saving";

function replaceAt(arr: string[], i: number, value: string): string[] {
  return arr.map((c, idx) => (idx === i ? value : c));
}

type Target =
  | { kind: "session"; sessionId: string }
  | { kind: "personal" }
  | { kind: "edit"; handId: string };

export function HandLogger({ target }: { target: Target }) {
  const { data } = useSession();
  const token = data?.accessToken;
  const router = useRouter();

  const sessionId = target.kind === "session" ? target.sessionId : null;
  const isEdit = target.kind === "edit";
  const editHandId = target.kind === "edit" ? target.handId : null;

  const [groupId, setGroupId] = useState<string | null>(null);
  // For an edited hand, whether it belongs to a group (null = personal-only).
  const [editGroupId, setEditGroupId] = useState<string | null>(null);
  const isPersonal = target.kind === "personal" || (isEdit && editGroupId === null);

  const [notFound, setNotFound] = useState(false);
  const [loadError, setLoadError] = useState(""); // edit-mode hand fetch failed
  // Edit jumps straight to the confirm form once the hand loads.
  const [phase, setPhase] = useState<Phase>(isEdit ? "loading" : "idle");
  const [error, setError] = useState("");

  const [board, setBoard] = useState<string[]>([]);
  const [players, setPlayers] = useState<Player[]>([]);
  const [tags, setTags] = useState<string[]>([]);
  const [pot, setPot] = useState("");
  const [notes, setNotes] = useState("");
  const [location, setLocation] = useState(""); // personal hands note where it was
  const [saveToPersonal, setSaveToPersonal] = useState(false); // group hands → my folder
  const [quality, setQuality] = useState<DetectResult["quality"] | null>(null);
  const [winningHand, setWinningHand] = useState<string | null>(null);
  const [tie, setTie] = useState(false);
  const [evaluating, setEvaluating] = useState(false);
  const [editingCards, setEditingCards] = useState(false);
  // Signature of the cards at the last winner evaluation; if the current cards
  // differ, the shown winner is stale and we re-check.
  const [evaluatedKey, setEvaluatedKey] = useState<string | null>(null);
  const [winnerNote, setWinnerNote] = useState<string | null>(null);

  const cardsKey = (b: string[], ps: { hole_cards: string[] }[]) =>
    JSON.stringify([b, ps.map((p) => p.hole_cards)]);

  const loadSession = useCallback(async () => {
    if (!token || sessionId === null) return;
    const res = await apiFetch(`/sessions/${sessionId}`, token);
    if (res.ok) setGroupId((await res.json()).group_id);
    else if (res.status === 404) setNotFound(true);
  }, [token, sessionId]);

  // Edit mode: load the existing hand straight into the confirm form.
  const loadHand = useCallback(async () => {
    if (!token || editHandId === null) return;
    setLoadError("");
    let res: Response;
    try {
      res = await apiFetch(`/hands/${editHandId}`, token);
    } catch {
      setLoadError("Couldn't reach the server. Try again.");
      return;
    }
    if (res.status === 404) {
      setNotFound(true);
      return;
    }
    if (!res.ok) {
      setLoadError("Couldn't load the hand. Try again.");
      return;
    }
    const h = await res.json();
    setEditGroupId(h.group_id ?? null);
    setBoard(h.board ?? []);
    setPlayers(
      (h.players ?? []).map((p: Player) => ({
        name: p.name,
        hole_cards: p.hole_cards ?? [],
        won: Boolean(p.won),
        hand_description: p.hand_description ?? null,
      })),
    );
    setTags(h.tags ?? []);
    setPot(h.pot != null ? String(h.pot / 100) : "");
    setNotes(h.notes ?? "");
    setLocation(h.location ?? "");
    setSaveToPersonal(Boolean(h.saved_to_personal));
    setWinningHand(h.winning_hand ?? null);
    setTie((h.players ?? []).filter((p: Player) => p.won).length > 1);
    setEvaluatedKey(
      cardsKey(h.board ?? [], (h.players ?? []).map((p: Player) => ({ hole_cards: p.hole_cards ?? [] }))),
    );
    setPhase("confirm");
  }, [token, editHandId]);

  useEffect(() => {
    loadSession();
    loadHand();
  }, [loadSession, loadHand]);

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!token) {
      setError("Still signing you in — try again in a moment.");
      return;
    }
    setPhase("loading");
    setError("");
    const fd = new FormData();
    fd.append("file", file);
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 100_000);
    try {
      const res = await fetch(`${API_URL}/hands/detect`, {
        method: "POST",
        body: fd,
        headers: { Authorization: `Bearer ${token}` },
        signal: ctrl.signal,
      });
      const body = await res.json().catch(() => null);
      if (!res.ok) throw new Error(apiError(body, `Couldn't read the photo (${res.status})`));
      const r = body as DetectResult;
      setBoard(r.board ?? []);
      setPlayers(
        (r.players ?? []).map((p, i) => ({
          name: p.name || `Player ${i + 1}`,
          hole_cards: p.hole_cards ?? [],
          won: Boolean(p.won),
          hand_description: p.hand_description ?? null,
        })),
      );
      setWinningHand(r.winning_hand ?? null);
      setTie(Boolean(r.tie));
      setEvaluatedKey(
        cardsKey(r.board ?? [], (r.players ?? []).map((p) => ({ hole_cards: p.hole_cards ?? [] }))),
      );
      setWinnerNote(null);
      setQuality(r.quality ?? null);
      setEditingCards(false);
      setPhase("confirm");
    } catch (err) {
      const msg =
        err instanceof DOMException && err.name === "AbortError"
          ? "That took too long — the card reader may be waking up. Try again."
          : err instanceof Error
            ? err.message
            : "Something went wrong";
      setError(msg);
      setPhase("idle");
    } finally {
      clearTimeout(timer);
    }
  }

  function setPlayer(i: number, patch: Partial<Player>) {
    setPlayers((prev) => prev.map((p, idx) => (idx === i ? { ...p, ...patch } : p)));
  }

  // A manual winner change overrides the auto-detected result, so recompute the
  // summary (a 2+ winner is a split; the winning hand is the lone winner's hand).
  function toggleWon(i: number, won: boolean) {
    const next = players.map((p, idx) => (idx === i ? { ...p, won } : p));
    setPlayers(next);
    const winners = next.filter((p) => p.won);
    setTie(winners.length > 1);
    setWinningHand(winners.length === 1 ? winners[0].hand_description ?? null : null);
  }

  // Auto winner is heads-up only (the PokerVision evaluator is 2-handed).
  const canEvaluate =
    players.length === 2 &&
    players.every((p) => p.hole_cards.length === 2) &&
    board.length >= 3 &&
    board.length <= 5;

  function labelFor(ps: Player[], isTie: boolean): string | null {
    const won = ps.filter((p) => p.won);
    return isTie || won.length > 1 ? "Split pot" : won.length === 1 ? won[0].name : null;
  }

  async function reEvaluate() {
    if (!token || !canEvaluate) return;
    setEvaluating(true);
    setError("");
    const prevLabel = labelFor(players, tie);
    const res = await apiFetch("/hands/evaluate", token, {
      method: "POST",
      body: JSON.stringify({
        player1_cards: players[0].hole_cards,
        community_cards: board,
        player2_cards: players[1].hole_cards,
      }),
    });
    const body = await res.json().catch(() => null);
    setEvaluating(false);
    if (!res.ok) {
      setError(apiError(body, "Couldn't determine the winner"));
      return;
    }
    const r = body as EvalResult;
    const next = players.map((p, i) => ({
      ...p,
      won: Boolean(r.players[i]?.won),
      hand_description: r.players[i]?.hand_description ?? p.hand_description,
    }));
    setPlayers(next);
    setWinningHand(r.winning_hand ?? null);
    setTie(Boolean(r.tie));
    setEvaluatedKey(cardsKey(board, players));
    const newLabel = labelFor(next, Boolean(r.tie));
    setWinnerNote(
      prevLabel && newLabel && prevLabel !== newLabel
        ? `That fix changed the winner — ${newLabel} now wins (was ${prevLabel}).`
        : null,
    );
  }

  // The shown winner is stale if the cards changed since the last evaluation.
  const winnerStale =
    canEvaluate && evaluatedKey !== null && evaluatedKey !== cardsKey(board, players);

  // Finishing card edits re-runs just the winner logic (heads-up).
  function finishEditing() {
    setEditingCards(false);
    if (canEvaluate && evaluatedKey !== cardsKey(board, players)) reEvaluate();
  }

  function renderBoard() {
    return (
      <section className="rounded-xl border border-neutral-800 bg-neutral-900/40 p-4">
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-neutral-400">Community (3–5)</h2>
          {editingCards && (
            <div className="flex gap-2 text-xs">
              <button
                onClick={() => setBoard((b) => (b.length < 5 ? [...b, "AS"] : b))}
                disabled={board.length >= 5}
                className="text-emerald-400 disabled:opacity-40"
              >
                + card
              </button>
              <button
                onClick={() => setBoard((b) => b.slice(0, -1))}
                disabled={board.length === 0}
                className="text-neutral-400 disabled:opacity-40"
              >
                − card
              </button>
            </div>
          )}
        </div>
        <div className="flex flex-wrap justify-center gap-2">
          {board.length === 0 && <span className="text-sm text-neutral-600">—</span>}
          {board.map((c, i) =>
            editingCards ? (
              <CardEditor key={i} card={c} onChange={(v) => setBoard(replaceAt(board, i, v))} />
            ) : (
              <PlayingCard key={i} card={c} />
            ),
          )}
        </div>
      </section>
    );
  }

  function renderPlayer(pi: number) {
    const p = players[pi];
    return (
      <div
        key={pi}
        className={`rounded-xl p-4 ${
          p.won ? "" : "border border-neutral-800 bg-neutral-900/40"
        }`}
        style={p.won ? WINNER_SEAT : undefined}
      >
        <div className="flex items-center gap-2">
          <input
            value={p.name}
            onChange={(e) => setPlayer(pi, { name: e.target.value })}
            maxLength={80}
            className="flex-1 rounded-lg border border-neutral-800 bg-neutral-900 px-3 py-1.5 text-sm outline-none focus:border-neutral-600"
          />
          {p.won && <span aria-label="winner">👑</span>}
          <label className="flex shrink-0 items-center gap-1.5 text-xs text-neutral-300">
            <input type="checkbox" checked={p.won} onChange={(e) => toggleWon(pi, e.target.checked)} />
            Won
          </label>
          {editingCards && (
            <button
              onClick={() => setPlayers((arr) => arr.filter((_, idx) => idx !== pi))}
              className="shrink-0 text-xs text-red-400/80 hover:text-red-400"
            >
              Remove
            </button>
          )}
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          {editingCards ? (
            <>
              {p.hole_cards.map((c, ci) => (
                <CardEditor
                  key={ci}
                  card={c}
                  onChange={(v) => setPlayer(pi, { hole_cards: replaceAt(p.hole_cards, ci, v) })}
                />
              ))}
              <button
                onClick={() =>
                  setPlayer(pi, {
                    hole_cards: p.hole_cards.length < 2 ? [...p.hole_cards, "AS"] : p.hole_cards,
                  })
                }
                disabled={p.hole_cards.length >= 2}
                className="text-xs text-emerald-400 disabled:opacity-40"
              >
                + card
              </button>
              {p.hole_cards.length > 0 && (
                <button
                  onClick={() => setPlayer(pi, { hole_cards: p.hole_cards.slice(0, -1) })}
                  className="text-xs text-neutral-400"
                >
                  − card
                </button>
              )}
            </>
          ) : (
            <>
              {p.hole_cards.length === 0 && (
                <span className="text-sm text-neutral-600">hole cards unknown</span>
              )}
              {p.hole_cards.map((c, ci) => (
                <PlayingCard key={ci} card={c} />
              ))}
            </>
          )}
        </div>
        {p.hand_description && (
          <p className="mt-2 text-xs text-neutral-500">{p.hand_description}</p>
        )}
      </div>
    );
  }

  const winnerName = labelFor(players, tie);

  const canSave =
    board.length >= 3 &&
    board.length <= 5 &&
    players.length >= 1 &&
    players.every((p) => p.name.trim().length > 0);

  async function save() {
    if (target.kind === "session" && !groupId) return;
    let potMinor: number | null = null;
    if (pot.trim()) {
      potMinor = toMinor(pot);
      if (potMinor === null) {
        setError("Pot must be a number, e.g. 120.");
        return;
      }
    }
    setPhase("saving");
    setError("");
    const playersBody = players.map((p) => ({
      name: p.name.trim(),
      hole_cards: p.hole_cards,
      won: p.won,
      hand_description: p.hand_description,
    }));
    const common = {
      board,
      players: playersBody,
      tags,
      pot: potMinor,
      notes: notes.trim() || null,
      winning_hand: winningHand,
    };
    let res: Response;
    if (isEdit) {
      res = await apiFetch(`/hands/${editHandId}`, token, {
        method: "PATCH",
        body: JSON.stringify({
          ...common,
          location: location.trim() || null,
          save_to_personal: saveToPersonal,
        }),
      });
    } else if (isPersonal) {
      res = await apiFetch(`/me/hands`, token, {
        method: "POST",
        body: JSON.stringify({ ...common, location: location.trim() || null }),
      });
    } else {
      res = await apiFetch(`/groups/${groupId}/hands`, token, {
        method: "POST",
        body: JSON.stringify({ ...common, session_id: sessionId, save_to_personal: saveToPersonal }),
      });
    }
    const body = await res.json().catch(() => null);
    if (res.ok) {
      router.push(`/app/hands/${isEdit ? editHandId : body.id}`);
    } else {
      setError(apiError(body, isEdit ? "Couldn't save your changes" : "Couldn't save the hand"));
      setPhase("confirm");
    }
  }

  if (notFound) {
    return (
      <main className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center gap-4 px-6 text-center">
        <p className="text-neutral-400">
          {isEdit
            ? "That hand doesn't exist or isn't yours."
            : "That session doesn't exist or isn't yours."}
        </p>
        <Link href="/app" className="text-sm text-emerald-400 hover:underline">
          ← Back to your groups
        </Link>
      </main>
    );
  }

  if (isEdit && loadError) {
    return (
      <main className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center gap-4 px-6 text-center">
        <p className="text-neutral-400">{loadError}</p>
        <div className="flex items-center gap-4">
          <button
            onClick={() => {
              setPhase("loading");
              loadHand();
            }}
            className="rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-black transition hover:bg-emerald-400"
          >
            Try again
          </button>
          <Link
            href={`/app/hands/${editHandId}`}
            className="text-sm text-emerald-400 hover:underline"
          >
            ← Back to the hand
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col gap-6 px-6 py-10">
      <Link
        href={
          isEdit
            ? `/app/hands/${editHandId}`
            : isPersonal
              ? "/app/me/media"
              : `/app/sessions/${sessionId}`
        }
        className="text-sm text-neutral-500 hover:text-neutral-300"
      >
        ← {isEdit ? "Back to the hand" : isPersonal ? "My hands" : "Back to session"}
      </Link>
      <h1 className="text-2xl font-bold tracking-tight">
        {isEdit ? "✏️ Edit hand" : "📸 Log the hand"}
      </h1>

      {phase === "idle" && (
        <div className="flex flex-col items-center gap-4 py-6">
          <p className="text-center text-sm text-neutral-400">
            Snap the table at showdown — we&apos;ll read the board and hole cards, then
            you confirm.
          </p>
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
          {error && <p className="text-sm text-red-400">{error}</p>}
        </div>
      )}

      {phase === "loading" && (
        <div className="flex flex-col items-center gap-3 py-10">
          <div className="h-10 w-10 animate-spin rounded-full border-4 border-emerald-400 border-t-transparent" />
          <p className="text-sm text-neutral-400">
            {isEdit
              ? "Loading the hand…"
              : "Reading the table… the first read can take ~30s while the model wakes up."}
          </p>
        </div>
      )}

      {(phase === "confirm" || phase === "saving") && (
        <div className="flex flex-col gap-5">
          {quality && quality.ok === false && (
            <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm text-amber-200">
              This photo was hard to read — double-check the cards below, or
              <button onClick={() => setPhase("idle")} className="ml-1 underline">
                retake the photo
              </button>
              .
              {quality.reasons?.length ? (
                <ul className="mt-2 list-disc pl-5 text-amber-200/80">
                  {quality.reasons.map((r, i) => (
                    <li key={i}>{r}</li>
                  ))}
                </ul>
              ) : null}
            </div>
          )}

          {/* Winner (auto-determined; re-runs after card fixes) */}
          <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-center">
            {evaluating ? (
              <p className="text-sm text-amber-200">Re-checking the winner…</p>
            ) : winnerStale ? (
              <p className="text-sm text-amber-200">Cards changed — re-check the winner.</p>
            ) : winnerName ? (
              <p className="font-semibold text-amber-200">
                🏆 {winnerName}
                {tie ? "" : " wins"}
                {winningHand ? (
                  <span className="font-normal text-amber-300/80"> · {winningHand}</span>
                ) : null}
              </p>
            ) : (
              <p className="text-sm text-neutral-400">
                Mark the winner below{canEvaluate ? ", or auto-detect it" : ""}.
              </p>
            )}
            {winnerNote && !winnerStale && !evaluating && (
              <p className="mt-1 text-xs text-amber-300/90">⚠️ {winnerNote}</p>
            )}
            {canEvaluate && !evaluating && (
              <button
                onClick={reEvaluate}
                className="mt-2 rounded-md border border-amber-500/40 px-3 py-1 text-xs font-medium text-amber-200 transition hover:bg-amber-500/10"
              >
                Re-check winner
              </button>
            )}
          </div>

          {/* Fix-cards toggle: real playing cards by default, editors on demand */}
          <div className="flex items-center justify-between">
            <span className="text-xs text-neutral-500">
              {editingCards ? "Adjust any misread card, then tap Done." : "Detected cards"}
            </span>
            <button
              onClick={() => (editingCards ? finishEditing() : setEditingCards(true))}
              className="rounded-md border border-neutral-700 px-3 py-1 text-xs font-medium text-neutral-200 transition hover:bg-neutral-900"
            >
              {editingCards ? "✓ Done" : "✏️ Fix cards"}
            </button>
          </div>

          {/* Felt table under a polished rail; community sits between players */}
          <div className="rounded-3xl p-1.5 shadow-xl" style={{ background: RAIL }}>
          <div
            className="flex flex-col gap-3 rounded-[1.3rem] p-4"
            style={{ background: FELT, boxShadow: FELT_INSET }}
          >
            {players[0] && renderPlayer(0)}
            {renderBoard()}
            {players.slice(1).map((_, i) => renderPlayer(i + 1))}
            {editingCards && (
              <button
                onClick={() =>
                  setPlayers((p) => [
                    ...p,
                    {
                      name: `Player ${p.length + 1}`,
                      hole_cards: ["AS", "KS"],
                      won: false,
                      hand_description: null,
                    },
                  ])
                }
                className="self-center text-xs text-emerald-400"
              >
                + player
              </button>
            )}
          </div>
          </div>

          {/* Tags */}
          <section>
            <h2 className="mb-2 text-sm font-semibold text-neutral-400">Tags</h2>
            <div className="flex flex-wrap gap-2">
              {TAGS.map((t) => {
                const on = tags.includes(t.key);
                return (
                  <button
                    key={t.key}
                    onClick={() =>
                      setTags((cur) =>
                        on ? cur.filter((x) => x !== t.key) : [...cur, t.key],
                      )
                    }
                    className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
                      on
                        ? "border-emerald-600/50 bg-emerald-500/15 text-emerald-300"
                        : "border-neutral-700 text-neutral-400 hover:text-neutral-200"
                    }`}
                  >
                    {t.label}
                  </button>
                );
              })}
            </div>
          </section>

          {/* Location (personal hands only — group hands use the session's) */}
          {isPersonal && (
            <label className="flex flex-col gap-1">
              <span className="text-xs text-neutral-500">Location (optional)</span>
              <input
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                maxLength={120}
                placeholder="Where was this hand?"
                className="rounded-lg border border-neutral-800 bg-neutral-900 px-3 py-2 text-sm outline-none focus:border-neutral-600"
              />
            </label>
          )}

          {/* Pot + notes */}
          <label className="flex flex-col gap-1">
            <span className="text-xs text-neutral-500">Pot (optional)</span>
            <input
              inputMode="decimal"
              value={pot}
              onChange={(e) => setPot(e.target.value)}
              placeholder="0.00"
              className="rounded-lg border border-neutral-800 bg-neutral-900 px-3 py-2 text-sm outline-none focus:border-neutral-600"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-xs text-neutral-500">Notes (optional)</span>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={2}
              maxLength={2000}
              className="rounded-lg border border-neutral-800 bg-neutral-900 px-3 py-2 text-sm outline-none focus:border-neutral-600"
            />
          </label>

          {/* Group hands: optionally keep a copy in the personal folder */}
          {!isPersonal && (
            <label className="flex items-center gap-2 text-sm text-neutral-300">
              <input
                type="checkbox"
                checked={saveToPersonal}
                onChange={(e) => setSaveToPersonal(e.target.checked)}
              />
              Also save to my personal folder
            </label>
          )}

          {error && <p className="text-sm text-red-400">{error}</p>}

          <div className="flex gap-2">
            <button
              onClick={save}
              disabled={!canSave || phase === "saving" || (target.kind === "session" && !groupId)}
              className="flex-1 rounded-lg bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-black transition hover:bg-emerald-400 disabled:opacity-50"
            >
              {phase === "saving" ? "Saving…" : isEdit ? "Save changes" : "Save hand"}
            </button>
            <button
              onClick={() => (isEdit ? router.push(`/app/hands/${editHandId}`) : setPhase("idle"))}
              className="rounded-lg border border-neutral-700 px-4 py-2.5 text-sm font-medium text-neutral-300 transition hover:bg-neutral-900"
            >
              {isEdit ? "Cancel" : "Retake"}
            </button>
          </div>
          {!canSave && (
            <p className="text-center text-xs text-neutral-600">
              Need a 3–5 card board and at least one named player to save.
            </p>
          )}
        </div>
      )}
    </main>
  );
}
