"use client";

import { useState } from "react";

import { SECONDARY } from "@/lib/button";
import { googleCalendarUrl } from "@/lib/calendar";
import { ChipRow } from "@/lib/chip";
import { countdown, formatMoment } from "@/lib/dates";
import { ANSWERS, type Answer, type GameNight } from "@/lib/game-nights";
import { Icon } from "@/lib/icons";
import { ShareButton } from "@/lib/share-buttons";
import { Sheet } from "@/lib/sheet";
import { ErrorNote } from "@/lib/states";
import { useAction, useApiSend } from "@/lib/use-api";
import { useUserId } from "@/lib/use-user-id";

import { AnswersSheet } from "./answers-sheet";

/** One planned game: my answer, who else is in, and how to tell the others. */
export function GameCard({
  game,
  isHost,
  refresh,
}: {
  game: GameNight;
  isHost: boolean;
  refresh: () => Promise<unknown>;
}) {
  const myId = useUserId();
  const send = useApiSend();
  const { run, busy, error } = useAction();
  const [sheet, setSheet] = useState<"answers" | "calendar" | null>(null);
  const dismiss = () => setSheet(null);

  const startsAt = new Date(game.starts_at);
  const when = formatMoment(startsAt);
  const page = `/app/groups/${game.group_id}`;
  const mine = game.players.find((p) => p.user_id === myId)?.answer;
  const going = game.players.filter((p) => p.answer === "going");

  const answer = (userId: string | null, value: Answer) =>
    run(async () => {
      await send("PUT", `/game-nights/${game.id}/answer`, { answer: value, user_id: userId });
      await refresh();
    });

  return (
    <article className="rounded-[28px] bg-panel p-5">
      <div className="flex items-start justify-between gap-4">
        <h2 className="text-lg leading-snug font-semibold tracking-tight">{when}</h2>
        <span className="mt-0.5 shrink-0 text-sm text-muted">{countdown(startsAt)}</span>
      </div>
      {game.location && (
        <p className="mt-0.5 break-words">
          <bdi>{game.location}</bdi>
        </p>
      )}
      {game.notes && (
        <p dir="auto" className="mt-1 text-[15px] break-words whitespace-pre-line text-muted">
          {game.notes}
        </p>
      )}

      <div role="group" aria-label="Are you in?" className="mt-4 flex gap-2">
        {ANSWERS.map(({ value, mine: label }) => (
          <button
            key={value}
            type="button"
            aria-pressed={mine === value}
            disabled={busy}
            onClick={() => answer(myId, value)}
            className={`min-h-13 flex-1 rounded-2xl font-semibold transition ${
              mine === value
                ? "bg-white/10 ring-2 ring-ivory ring-inset"
                : "bg-white/6 text-ivory/90 hover:bg-white/10"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <button
        type="button"
        onClick={() => setSheet("answers")}
        className="-mx-2 mt-2 flex min-h-13 w-[calc(100%+1rem)] items-center gap-3 rounded-2xl px-2 py-2 text-left transition hover:bg-raised"
      >
        {going.length > 0 && <ChipRow people={going} max={5} />}
        <span className="min-w-0 flex-1 text-[15px]">{summary(game)}</span>
        <Icon name="next" size={18} className="text-faint" />
      </button>

      {error && !sheet && (
        <div className="mb-3">
          <ErrorNote>{error}</ErrorNote>
        </div>
      )}
      <div className="mt-2 grid grid-cols-2 gap-3 max-[359px]:grid-cols-1">
        <ShareButton
          text={`Poker: ${when}${game.location ? `, ${game.location}` : ""}. Are you in?`}
          path={page}
          label="Ask the others"
          className={`${SECONDARY} px-3!`}
        />
        <button
          type="button"
          onClick={() => setSheet("calendar")}
          className={`${SECONDARY} px-3!`}
        >
          Add to calendar
        </button>
      </div>

      {sheet === "answers" && (
        <AnswersSheet
          game={game}
          isHost={isHost}
          busy={busy}
          error={error}
          onAnswer={answer}
          refresh={refresh}
          onClose={dismiss}
        />
      )}
      {sheet === "calendar" && (
        <Sheet title="Add to your calendar" onClose={dismiss}>
          <div className="flex flex-col gap-3">
            <a
              href={googleCalendarUrl(game, new URL(page, window.location.origin).href)}
              target="_blank"
              rel="noopener noreferrer"
              className={SECONDARY}
            >
              Google Calendar
            </a>
            <a href={`/app/game-nights/${game.id}/calendar.ics`} className={SECONDARY}>
              Apple or Outlook
            </a>
          </div>
        </Sheet>
      )}
    </article>
  );
}

/** "4 in, 1 maybe, 2 haven't answered": the last is usually what the host wants to know. */
function summary({ players }: GameNight): string {
  const count = (answer: Answer | null) => players.filter((p) => p.answer === answer).length;
  const [going, maybe, silent] = [count("going"), count("maybe"), count(null)];
  return [
    going > 0 ? `${going} in` : "Nobody is in yet",
    maybe > 0 && `${maybe} maybe`,
    silent > 0 && `${silent} ${silent === 1 ? "hasn't" : "haven't"} answered`,
  ]
    .filter(Boolean)
    .join(", ");
}
