"use client";

import Link from "next/link";
import { useState } from "react";

import { localDate } from "@/lib/dates";
import {
  EMOJI,
  type FeedEvent,
  type HandLogged,
  type SessionResult,
  withMyReaction,
} from "@/lib/feed";
import { formatMinor } from "@/lib/money";
import { ErrorNote } from "@/lib/states";
import { useAction, useApi, useApiPages, useApiSend } from "@/lib/use-api";

const PAGE_SIZE = 15;
/** Others react and comment while you look. */
const LIVE_REFRESH_MS = 15_000;

/** What happened in the group, with reactions and comments. */
export function FeedSection({ groupId, currency }: { groupId: string; currency: string }) {
  const feed = useApiPages<FeedEvent>(`/groups/${groupId}/feed`, PAGE_SIZE, {
    refreshInterval: LIVE_REFRESH_MS,
  });

  /** Show the change straight away; put it back if the API says no. */
  function change(next: FeedEvent, request: () => Promise<FeedEvent>) {
    const put = (event: FeedEvent) => (pages: FeedEvent[][] = []) =>
      pages.map((page) => page.map((e) => (e.id === event.id ? event : e)));
    return feed.mutate(async (pages) => put(await request())(pages), {
      optimisticData: put(next),
      revalidate: false,
    });
  }

  return (
    <section>
      <h2 className="mb-2 text-sm font-semibold text-neutral-400">Activity</h2>
      {feed.error ? (
        <ErrorNote>{feed.error.message}</ErrorNote>
      ) : !feed.rows ? (
        <p className="text-sm text-neutral-600">Loading…</p>
      ) : feed.rows.length === 0 ? (
        <p className="rounded-lg border border-neutral-800 bg-neutral-900/40 px-4 py-5 text-center text-sm text-neutral-500">
          Nothing yet. Results and logged hands show up here.
        </p>
      ) : (
        <ul className="flex flex-col gap-2">
          {feed.rows.map((event) => (
            <EventCard
              key={event.id}
              event={event}
              currency={currency}
              onReact={change}
              onComment={() => feed.mutate()}
            />
          ))}
        </ul>
      )}
      {feed.hasMore && (
        <button
          type="button"
          onClick={feed.loadMore}
          disabled={feed.loadingMore}
          className="mt-2 w-full py-2.5 text-sm text-neutral-500 transition hover:text-neutral-300 disabled:opacity-50"
        >
          Show older
        </button>
      )}
    </section>
  );
}

function EventCard({
  event,
  currency,
  onReact,
  onComment,
}: {
  event: FeedEvent;
  currency: string;
  onReact: (next: FeedEvent, request: () => Promise<FeedEvent>) => Promise<unknown>;
  onComment: () => Promise<unknown>;
}) {
  const send = useApiSend();
  const { run, busy, error } = useAction();
  const [picking, setPicking] = useState(false);
  const [talking, setTalking] = useState(false);

  function toggle(emoji: string) {
    const mine = event.reactions.find((r) => r.emoji === emoji)?.mine;
    const url = `/feed/${event.id}/reactions`;
    setPicking(false);
    run(() =>
      onReact(withMyReaction(event, emoji, !mine), () =>
        mine ? send("DELETE", `${url}/${mine}`) : send("POST", url, { emoji }),
      ),
    );
  }

  return (
    <li className="rounded-lg border border-neutral-800 bg-neutral-900/60">
      {event.type === "session_result" ? (
        <Result event={event} currency={currency} />
      ) : event.type === "hand_logged" ? (
        <Hand event={event} currency={currency} />
      ) : null}

      <div className="flex flex-wrap items-center gap-1.5 px-3 pb-3">
        {event.reactions.map((r) => (
          <button
            key={r.emoji}
            type="button"
            onClick={() => toggle(r.emoji)}
            disabled={busy}
            aria-pressed={r.mine !== null}
            className={`rounded-full border px-2.5 py-1.5 text-xs tabular-nums transition ${
              r.mine
                ? "border-emerald-600/60 bg-emerald-500/15 text-emerald-300"
                : "border-neutral-700 text-neutral-400 hover:border-neutral-600"
            }`}
          >
            {r.emoji} {r.count}
          </button>
        ))}
        <button
          type="button"
          onClick={() => setPicking(!picking)}
          aria-expanded={picking}
          className="rounded-full px-2.5 py-1.5 text-xs text-neutral-500 transition hover:text-neutral-300"
        >
          React
        </button>
        <button
          type="button"
          onClick={() => setTalking(!talking)}
          aria-expanded={talking}
          className="ml-auto rounded-full px-2.5 py-1.5 text-xs text-neutral-500 transition hover:text-neutral-300"
        >
          {event.comments === 0
            ? "Comment"
            : event.comments === 1
              ? "1 comment"
              : `${event.comments} comments`}
        </button>
        {picking && (
          <div className="grid w-full grid-cols-6 gap-1">
            {EMOJI.map((emoji) => (
              <button
                key={emoji}
                type="button"
                onClick={() => toggle(emoji)}
                disabled={busy}
                className="rounded-lg py-1.5 text-xl transition hover:bg-neutral-800"
              >
                {emoji}
              </button>
            ))}
          </div>
        )}
      </div>
      {error && (
        <div className="px-3 pb-3">
          <ErrorNote>{error}</ErrorNote>
        </div>
      )}
      {talking && <Comments eventId={event.id} onChange={onComment} />}
    </li>
  );
}

const CARD_LINK =
  "flex items-start justify-between gap-3 rounded-t-lg px-4 pt-3 pb-2 transition hover:bg-neutral-900";

function Result({ event, currency }: { event: SessionResult; currency: string }) {
  const { session_id, played_on, winners, won, players, buy_ins } = event.payload;
  const names = new Intl.ListFormat("en").formatToParts(winners);
  return (
    <Link href={`/app/sessions/${session_id}`} className={CARD_LINK}>
      <span className="min-w-0">
        {winners.length === 0 ? (
          <span className="font-medium">🤝 Everyone broke even</span>
        ) : (
          <span className="font-medium break-words text-amber-200">
            🏆{" "}
            {names.map((part, i) =>
              part.type === "element" ? <bdi key={i}>{part.value}</bdi> : part.value,
            )}{" "}
            won {formatMinor(won, currency)}
            {winners.length > 1 && " each"}
          </span>
        )}
        <span className="mt-0.5 block text-xs text-neutral-500">
          {players === 1 ? "1 player" : `${players} players`}, {formatMinor(buy_ins, currency)} in
          play
        </span>
      </span>
      <span className="shrink-0 text-xs text-neutral-500">{played_on}</span>
    </Link>
  );
}

function Hand({ event, currency }: { event: HandLogged; currency: string }) {
  const { hand_id, winner_name, winning_hand, pot } = event.payload;
  return (
    <Link href={`/app/hands/${hand_id}`} className={CARD_LINK}>
      <span className="min-w-0">
        <span className="break-words">
          🃏{" "}
          {winner_name ? (
            <>
              <bdi>{winner_name}</bdi> won a hand
            </>
          ) : (
            "A hand was logged"
          )}
          {winning_hand && <span className="text-neutral-400"> · {winning_hand}</span>}
        </span>
        {pot != null && (
          <span className="mt-0.5 block text-xs text-neutral-500">
            pot {formatMinor(pot, currency)}
          </span>
        )}
      </span>
      <span className="shrink-0 text-xs text-neutral-500">
        {localDate(new Date(event.created_at))}
      </span>
    </Link>
  );
}

type Comment = { id: string; display_name: string; text: string; can_delete: boolean };

function Comments({
  eventId,
  onChange,
}: {
  eventId: string;
  onChange: () => Promise<unknown>;
}) {
  const url = `/feed/${eventId}/comments`;
  const { data: comments, error: loadError, mutate } = useApi<Comment[]>(url, {
    refreshInterval: LIVE_REFRESH_MS,
  });
  const send = useApiSend();
  const { run, busy, error } = useAction();
  const [text, setText] = useState("");

  const reload = () => Promise.all([mutate(), onChange()]);

  function post(e: React.FormEvent) {
    e.preventDefault();
    if (!text.trim()) return;
    run(async () => {
      await send("POST", url, { text });
      setText("");
      await reload();
    });
  }

  function remove(comment: Comment) {
    run(async () => {
      await send("DELETE", `${url}/${comment.id}`);
      await reload();
    });
  }

  return (
    <div className="flex flex-col gap-3 border-t border-neutral-800 px-4 py-3 text-sm">
      {loadError ? (
        <ErrorNote>{loadError.message}</ErrorNote>
      ) : !comments ? (
        <p className="text-neutral-600">Loading…</p>
      ) : (
        comments.length > 0 && (
          <ul className="flex flex-col gap-2">
            {comments.map((c) => (
              <li key={c.id} className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <span className="text-xs text-neutral-500">
                    <bdi>{c.display_name}</bdi>
                  </span>
                  <p className="break-words whitespace-pre-line text-neutral-200" dir="auto">
                    {c.text}
                  </p>
                </div>
                {c.can_delete && (
                  <button
                    type="button"
                    onClick={() => remove(c)}
                    disabled={busy}
                    className="shrink-0 py-1 text-xs text-neutral-600 transition hover:text-red-400 disabled:opacity-50"
                  >
                    Delete
                  </button>
                )}
              </li>
            ))}
          </ul>
        )
      )}
      <form onSubmit={post} className="flex gap-2">
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Say something"
          aria-label="Your comment"
          maxLength={500}
          dir="auto"
          enterKeyHint="send"
          className="min-w-0 flex-1 rounded-lg border border-neutral-800 bg-neutral-900 px-3 py-2 text-sm outline-none focus:border-neutral-600"
        />
        <button
          type="submit"
          disabled={busy || !text.trim()}
          className="rounded-lg border border-neutral-700 px-4 py-2 text-sm font-medium text-neutral-300 transition hover:bg-neutral-900 disabled:opacity-50"
        >
          Send
        </button>
      </form>
      {error && <ErrorNote>{error}</ErrorNote>}
    </div>
  );
}
