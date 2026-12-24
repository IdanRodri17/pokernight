"use client";

import Link from "next/link";
import { Fragment, useState } from "react";

import { Chip } from "@/lib/chip";
import { localDate } from "@/lib/dates";
import { shortDay } from "@/lib/day";
import {
  EMOJI,
  type FeedEvent,
  type HandLogged,
  type SessionResult,
  type Winner,
  handWinners,
  withMyReaction,
} from "@/lib/feed";
import { Icon } from "@/lib/icons";
import { formatMinor } from "@/lib/money";
import { ErrorNote } from "@/lib/states";
import { useAction, useApiSend } from "@/lib/use-api";
import { useUserId } from "@/lib/use-user-id";

import { CommentsSheet } from "./comments-sheet";

const PILL =
  "inline-flex min-h-10 items-center gap-1.5 rounded-full px-3 text-[15px] font-medium tabular-nums transition";

/** One result or hand, with reactions and comments. */
export function EventCard({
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
    <li className="rounded-[28px] bg-panel p-2">
      {event.type === "session_result" ? (
        <Result event={event} currency={currency} />
      ) : (
        <Hand event={event} currency={currency} />
      )}

      <div className="flex flex-wrap items-center gap-1.5 px-2 pb-1.5">
        {event.reactions.map((r) => (
          <button
            key={r.emoji}
            type="button"
            onClick={() => toggle(r.emoji)}
            disabled={busy}
            aria-pressed={r.mine !== null}
            className={`${PILL} ${
              r.mine
                ? "bg-white/10 ring-2 ring-ivory ring-inset"
                : "bg-white/6 text-ivory/90 hover:bg-white/10"
            }`}
          >
            {r.emoji} {r.count}
          </button>
        ))}
        <button
          type="button"
          onClick={() => setPicking(!picking)}
          aria-label="React"
          aria-expanded={picking}
          className={`${PILL} text-muted hover:bg-white/6 hover:text-ivory`}
        >
          <Icon name="react" size={22} />
        </button>
        <button
          type="button"
          onClick={() => setTalking(true)}
          aria-label={
            event.comments === 0
              ? "Comment"
              : event.comments === 1
                ? "1 comment"
                : `${event.comments} comments`
          }
          className={`${PILL} ml-auto hover:bg-white/6 ${
            event.comments > 0 ? "" : "text-muted hover:text-ivory"
          }`}
        >
          <Icon name="comment" size={22} />
          {event.comments > 0 && event.comments}
        </button>
        {picking && (
          <div className="grid w-full grid-cols-6 gap-1">
            {EMOJI.map((emoji) => (
              <button
                key={emoji}
                type="button"
                onClick={() => toggle(emoji)}
                disabled={busy}
                className="min-h-12 rounded-2xl text-2xl transition hover:bg-white/10"
              >
                {emoji}
              </button>
            ))}
          </div>
        )}
      </div>
      {error && (
        <div className="px-2 pt-1 pb-2">
          <ErrorNote>{error}</ErrorNote>
        </div>
      )}
      {talking && (
        <CommentsSheet
          eventId={event.id}
          first={event.comments === 0}
          onChange={onComment}
          onClose={() => setTalking(false)}
        />
      )}
    </li>
  );
}

function Result({ event, currency }: { event: SessionResult; currency: string }) {
  const { session_id, played_on, winners, won, players, buy_ins } = event.payload;
  return (
    <Head
      href={`/app/sessions/${session_id}`}
      winners={winners}
      details={[
        players === 1 ? "1 player" : `${players} players`,
        `${formatMinor(buy_ins, currency)} in`,
        shortDay(played_on),
      ]}
    >
      {winners.length === 0 ? (
        "Everybody broke even"
      ) : (
        <>
          <Names of={winners} /> won {formatMinor(won, currency)}
          {winners.length > 1 && " each"}
        </>
      )}
    </Head>
  );
}

function Hand({ event, currency }: { event: HandLogged; currency: string }) {
  const { hand_id, winning_hand, pot } = event.payload;
  const winners = handWinners(event);
  return (
    <Head
      href={`/app/hands/${hand_id}`}
      winners={winners}
      details={[
        winning_hand,
        pot !== null && `${formatMinor(pot, currency)} pot`,
        shortDay(localDate(new Date(event.created_at))),
      ]}
    >
      {winners.length === 0 ? (
        "A hand was logged"
      ) : (
        <>
          <Names of={winners} /> {winners.length > 1 ? "split a pot" : "won a hand"}
        </>
      )}
    </Head>
  );
}

/** What happened, on the way to all of it. */
function Head({
  href,
  winners,
  details,
  children,
}: {
  href: string;
  winners: Winner[];
  details: (string | null | false)[];
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      className="flex items-center gap-3 rounded-[20px] p-2 transition hover:bg-raised"
    >
      {winners.length === 0 ? (
        <span className="grid size-11 shrink-0 place-items-center rounded-full bg-raised text-muted">
          <Icon name="hands" size={22} />
        </span>
      ) : (
        <span className="flex shrink-0">
          {winners.slice(0, 2).map((w, i) => (
            <span key={w.user_id ?? i} className={i > 0 ? "-ml-6" : ""}>
              <Chip id={w.user_id} name={w.display_name} size={44} />
            </span>
          ))}
        </span>
      )}
      <span className="min-w-0 flex-1">
        <span className="block leading-snug font-semibold break-words">{children}</span>
        <span className="block text-sm text-muted">{details.filter(Boolean).join(" · ")}</span>
      </span>
      <Icon name="next" size={18} className="text-faint" />
    </Link>
  );
}

/** "You, Dana, and Omer". */
function Names({ of: winners }: { of: Winner[] }) {
  const myId = useUserId();
  const isMe = (w: Winner) => w.user_id !== null && w.user_id === myId;
  const names = [
    ...winners.filter(isMe).map(() => "You"),
    ...winners.filter((w) => !isMe(w)).map((w) => w.display_name),
  ];
  return new Intl.ListFormat("en")
    .formatToParts(names)
    .map((part, i) =>
      part.type === "element" ? (
        <bdi key={i}>{part.value}</bdi>
      ) : (
        <Fragment key={i}>{part.value}</Fragment>
      ),
    );
}
