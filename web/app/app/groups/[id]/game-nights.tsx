"use client";

import { useRouter } from "next/navigation";
import { Fragment, useState } from "react";

import { googleCalendarUrl } from "@/lib/calendar";
import { countdown, formatMoment, localDate, localInput, today } from "@/lib/dates";
import type { Answer, GameNight, NightPlayer } from "@/lib/game-nights";
import { ShareButton } from "@/lib/share-buttons";
import { ErrorNote } from "@/lib/states";
import { useAction, useApi, useApiSend } from "@/lib/use-api";

const BUTTON =
  "rounded-lg border border-neutral-700 px-3 py-2.5 text-center text-sm font-medium text-neutral-300 transition hover:border-neutral-600 disabled:opacity-50";
const EMERALD_BUTTON =
  "rounded-lg border border-emerald-600/50 px-3 py-2.5 text-sm font-medium text-emerald-300 transition hover:bg-emerald-500/10 disabled:opacity-50";
const INPUT =
  "rounded-lg border border-neutral-800 bg-neutral-900 px-3 py-2 text-sm outline-none focus:border-neutral-600";

const ANSWERS: { value: Answer; label: string; chosen: string }[] = [
  {
    value: "going",
    label: "I'm in",
    chosen: "border-emerald-500/60 bg-emerald-500/15 text-emerald-300",
  },
  { value: "maybe", label: "Maybe", chosen: "border-neutral-500 bg-neutral-800 text-neutral-100" },
  { value: "out", label: "Can't", chosen: "border-neutral-500 bg-neutral-800 text-neutral-100" },
];

/** The next game: when, where, and who is in. */
export function GameNights({
  groupId,
  isHost,
  myId,
}: {
  groupId: string;
  isHost: boolean;
  myId: string | null;
}) {
  const { data: nights, error, mutate } = useApi<GameNight[]>(`/groups/${groupId}/game-nights`);
  const [planning, setPlanning] = useState(false);

  return (
    <section className="flex flex-col gap-2">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold text-neutral-400">Next game</h2>
        {!planning && nights && nights.length > 0 && (
          <button
            type="button"
            onClick={() => setPlanning(true)}
            className="py-1 text-xs text-neutral-500 transition hover:text-neutral-300"
          >
            + Plan another
          </button>
        )}
      </div>

      {error ? (
        <ErrorNote>{error.message}</ErrorNote>
      ) : !nights ? (
        <p className="text-sm text-neutral-600">Loading…</p>
      ) : (
        nights.map((night) => (
          <NightCard
            key={night.id}
            night={night}
            isHost={isHost}
            myId={myId}
            onChange={() => mutate()}
          />
        ))
      )}

      {planning ? (
        <NightForm
          groupId={groupId}
          onSaved={() => mutate()}
          onClose={() => setPlanning(false)}
        />
      ) : (
        nights?.length === 0 && (
          <button
            type="button"
            onClick={() => setPlanning(true)}
            className="rounded-lg border border-dashed border-neutral-700 px-4 py-5 text-sm text-neutral-400 transition hover:border-neutral-600 hover:text-neutral-300"
          >
            📅 Plan the next game and see who&apos;s in
          </button>
        )
      )}
    </section>
  );
}

function NightCard({
  night,
  isHost,
  myId,
  onChange,
}: {
  night: GameNight;
  isHost: boolean;
  myId: string | null;
  onChange: () => Promise<unknown>;
}) {
  const router = useRouter();
  const send = useApiSend();
  const { run, busy, error } = useAction();
  const [open, setOpen] = useState<"calendar" | "guests" | "edit" | "cancel" | null>(null);

  const startsAt = new Date(night.starts_at);
  const when = formatMoment(startsAt);
  const page = `/app/groups/${night.group_id}`;
  const guests = night.players.filter((p) => p.is_guest);
  const toggle = (panel: typeof open) => setOpen(open === panel ? null : panel);

  function answer(player: NightPlayer, value: Answer) {
    run(async () => {
      await send("PUT", `/game-nights/${night.id}/answer`, {
        answer: value,
        user_id: player.user_id,
      });
      await onChange();
    });
  }

  function start() {
    run(async () => {
      const { session_id } = await send<{ session_id: string }>(
        "POST",
        `/game-nights/${night.id}/start`,
        { played_on: localDate(startsAt) },
      );
      router.push(`/app/sessions/${session_id}`);
    });
  }

  function cancel() {
    run(async () => {
      await send("DELETE", `/game-nights/${night.id}`);
      await onChange();
    });
  }

  if (open === "edit") {
    return (
      <NightForm
        groupId={night.group_id}
        night={night}
        onSaved={onChange}
        onClose={() => setOpen(null)}
      />
    );
  }

  return (
    <article className="flex flex-col gap-4 rounded-xl border border-neutral-800 bg-neutral-900/60 p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="font-semibold">{when}</h3>
          {night.location && (
            <p className="mt-0.5 text-sm break-words text-neutral-400" dir="auto">
              {night.location}
            </p>
          )}
          {night.notes && (
            <p className="mt-1 text-sm break-words whitespace-pre-line text-neutral-500" dir="auto">
              {night.notes}
            </p>
          )}
        </div>
        <span className="shrink-0 rounded-full bg-neutral-800 px-2 py-0.5 text-xs text-neutral-300">
          {countdown(startsAt)}
        </span>
      </div>

      {night.players
        .filter((p) => p.user_id === myId)
        .map((me) => (
          <AnswerButtons
            key={me.user_id}
            player={me}
            busy={busy}
            onAnswer={(value) => answer(me, value)}
          />
        ))}

      <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
        <Names label="In" players={night.players.filter((p) => p.answer === "going")} />
        <Names label="Maybe" players={night.players.filter((p) => p.answer === "maybe")} />
        <Names label="Can't" players={night.players.filter((p) => p.answer === "out")} />
        <Names label="No answer" players={night.players.filter((p) => p.answer === null)} />
      </dl>

      {isHost && guests.length > 0 && (
        <button
          type="button"
          onClick={() => toggle("guests")}
          aria-expanded={open === "guests"}
          className="self-start py-1 text-xs text-neutral-500 underline decoration-neutral-700 underline-offset-4 transition hover:text-neutral-300"
        >
          {open === "guests" ? "Done with guests" : "Answer for a guest"}
        </button>
      )}
      {open === "guests" &&
        guests.map((guest) => (
          <div key={guest.user_id} className="flex flex-col gap-1.5">
            <p className="truncate text-sm text-neutral-400">
              <bdi>{guest.display_name}</bdi>
            </p>
            <AnswerButtons
              player={guest}
              busy={busy}
              onAnswer={(value) => answer(guest, value)}
            />
          </div>
        ))}

      {localDate(startsAt) <= today() && (
        <button type="button" onClick={start} disabled={busy} className={EMERALD_BUTTON}>
          Start the night
        </button>
      )}

      <div className="grid grid-cols-2 gap-2">
        <ShareButton
          text={`Poker: ${when}${night.location ? `, ${night.location}` : ""}. Are you in?`}
          path={page}
          label="Ask the group"
          className={BUTTON}
        />
        <button
          type="button"
          onClick={() => toggle("calendar")}
          aria-expanded={open === "calendar"}
          className={BUTTON}
        >
          Add to calendar
        </button>
        {open === "calendar" && (
          <>
            <a
              href={googleCalendarUrl(night, new URL(page, window.location.origin).href)}
              target="_blank"
              rel="noopener noreferrer"
              className={BUTTON}
            >
              Google
            </a>
            <a href={`/app/game-nights/${night.id}/calendar.ics`} className={BUTTON}>
              Apple or Outlook
            </a>
          </>
        )}
      </div>

      {night.can_edit &&
        (open === "cancel" ? (
          <div className="flex items-center justify-between gap-3 text-sm">
            <span className="text-neutral-400">Cancel this game for everyone?</span>
            <span className="flex shrink-0 gap-4">
              <button
                type="button"
                onClick={cancel}
                disabled={busy}
                className="py-1 text-red-400 transition hover:text-red-300 disabled:opacity-50"
              >
                Cancel it
              </button>
              <button
                type="button"
                onClick={() => setOpen(null)}
                className="py-1 text-neutral-300 transition hover:text-white"
              >
                Keep it
              </button>
            </span>
          </div>
        ) : (
          <div className="flex justify-between text-xs">
            <button
              type="button"
              onClick={() => setOpen("edit")}
              className="py-1 text-neutral-500 transition hover:text-neutral-300"
            >
              Change time or place
            </button>
            <button
              type="button"
              onClick={() => setOpen("cancel")}
              className="py-1 text-red-400/80 transition hover:text-red-400"
            >
              Cancel game
            </button>
          </div>
        ))}
      {error && <ErrorNote>{error}</ErrorNote>}
    </article>
  );
}

function AnswerButtons({
  player,
  busy,
  onAnswer,
}: {
  player: NightPlayer;
  busy: boolean;
  onAnswer: (value: Answer) => void;
}) {
  return (
    <div className="grid grid-cols-3 gap-2">
      {ANSWERS.map(({ value, label, chosen }) => (
        <button
          key={value}
          type="button"
          onClick={() => onAnswer(value)}
          disabled={busy}
          aria-pressed={player.answer === value}
          className={`rounded-lg border py-2.5 text-sm font-medium transition ${
            player.answer === value
              ? chosen
              : "border-neutral-700 text-neutral-400 hover:border-neutral-600"
          }`}
        >
          {player.is_guest && value === "going" ? "In" : label}
        </button>
      ))}
    </div>
  );
}

function Names({ label, players }: { label: string; players: NightPlayer[] }) {
  if (players.length === 0) return null;
  return (
    <>
      <dt className="text-neutral-500">
        {label} <span className="tabular-nums">({players.length})</span>
      </dt>
      <dd className="min-w-0 break-words text-neutral-300">
        {players.map((p, i) => (
          <Fragment key={p.user_id}>
            {i > 0 && ", "}
            <bdi>{p.display_name}</bdi>
          </Fragment>
        ))}
      </dd>
    </>
  );
}

/** Most groups play on a fixed day, so suggest a week after tonight. "Tonight" lasts
 *  until six in the morning: the next game gets planned while this one winds down. */
function suggestedStart(): Date {
  const at = new Date();
  at.setHours(at.getHours() - 6);
  at.setDate(at.getDate() + 7);
  at.setHours(20, 0, 0, 0);
  return at;
}

function NightForm({
  groupId,
  night,
  onSaved,
  onClose,
}: {
  groupId: string;
  night?: GameNight;
  onSaved: () => Promise<unknown>;
  onClose: () => void;
}) {
  const send = useApiSend();
  const { run, busy, error } = useAction();
  const [startsAt, setStartsAt] = useState(() =>
    localInput(night ? new Date(night.starts_at) : suggestedStart()),
  );
  const [location, setLocation] = useState(night?.location ?? "");
  const [notes, setNotes] = useState(night?.notes ?? "");

  function save(e: React.FormEvent) {
    e.preventDefault();
    run(async () => {
      await send(
        night ? "PUT" : "POST",
        night ? `/game-nights/${night.id}` : `/groups/${groupId}/game-nights`,
        {
          starts_at: new Date(startsAt).toISOString(),
          location: location.trim() || null,
          notes: notes.trim() || null,
        },
      );
      await onSaved();
      onClose();
    });
  }

  return (
    <form
      onSubmit={save}
      className="flex flex-col gap-3 rounded-xl border border-neutral-800 bg-neutral-900/60 p-4"
    >
      <label className="flex flex-col gap-1">
        <span className="text-xs text-neutral-500">When</span>
        <input
          type="datetime-local"
          required
          value={startsAt}
          onChange={(e) => setStartsAt(e.target.value)}
          className={`${INPUT} [color-scheme:dark]`}
        />
      </label>
      <label className="flex flex-col gap-1">
        <span className="text-xs text-neutral-500">Where</span>
        <input
          value={location}
          onChange={(e) => setLocation(e.target.value)}
          placeholder="e.g. Dana's place"
          maxLength={120}
          dir="auto"
          className={INPUT}
        />
      </label>
      <label className="flex flex-col gap-1">
        <span className="text-xs text-neutral-500">Note (optional)</span>
        <textarea
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Buy-in, chips, who brings the snacks"
          rows={2}
          maxLength={500}
          dir="auto"
          className={INPUT}
        />
      </label>
      {error && <ErrorNote>{error}</ErrorNote>}
      <div className="grid grid-cols-2 gap-2">
        <button type="submit" disabled={busy} className={EMERALD_BUTTON}>
          {night ? "Save" : "Plan it"}
        </button>
        <button type="button" onClick={onClose} className={BUTTON}>
          {night ? "Back" : "Not now"}
        </button>
      </div>
    </form>
  );
}
