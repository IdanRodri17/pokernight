"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { ICON, PRIMARY, QUIET, SECONDARY } from "@/lib/button";
import { Chip, EmptySeat } from "@/lib/chip";
import { playedFor, weekday } from "@/lib/day";
import { Icon } from "@/lib/icons";
import { formatMinor, netClass, netLabel } from "@/lib/money";
import { clothFor } from "@/lib/palette";
import { type Person, fromMySeat } from "@/lib/people";
import {
  CrowdChip,
  PokerTable,
  SEAT_CHIP,
  TableAmount,
  type TableSeat,
} from "@/lib/poker-table";
import { ClothScreen } from "@/lib/screen";
import { MAX_SEATS, fitIn } from "@/lib/seats";
import { Sheet } from "@/lib/sheet";
import { ErrorNote } from "@/lib/states";
import { ApiError, useAction } from "@/lib/use-api";
import { useUserId } from "@/lib/use-user-id";

import { AddPlayerSheet } from "./add-player-sheet";
import { BuyInForm } from "./buy-in-form";
import { CashOutForm } from "./cash-out-form";
import { Expenses } from "./expenses";
import { type Night, type Player, type Write, inSeatOrder } from "./night";
import { PlayerLine } from "./player-line";
import { PlayerSheet } from "./player-sheet";
import { useTournament } from "./tournament/tournament";

/** A person means the sheet with their numbers. */
type OpenSheet = Person | "cash out" | "add player" | "close anyway" | null;

export function OpenNight({
  night,
  write,
  refresh,
  action,
}: {
  night: Night;
  write: Write;
  refresh: () => Promise<unknown>;
  action: React.ReactNode;
}) {
  const [sheet, setSheet] = useState<OpenSheet>(null);
  const closing = useAction();

  const me = night.players.find((p) => p.is_me);
  const playing = night.players.filter((p) => p.cash_out === null);
  const allSquare = night.players.length > 0 && playing.length === 0 && night.balance === 0;
  const canClose = playing.length === 0 && night.balance === 0;
  const dismiss = () => setSheet(null);

  function close({ anyway = false } = {}) {
    closing.run(async () => {
      try {
        await write("POST", `/sessions/${night.id}/close${anyway ? "?override=true" : ""}`);
      } catch (err) {
        if (!(err instanceof ApiError) || err.status !== 409) throw err;
        await refresh(); // somebody changed a number, or closed the night, a moment ago
        setSheet("close anyway");
      }
    });
  }

  return (
    <ClothScreen
      cloth={clothFor(night.group_id)}
      title={night.title || night.group_name}
      subtitle={weekday(night.played_on)}
      back={{ href: `/app/groups/${night.group_id}`, label: "Back to the table" }}
      action={action}
      top={<Table night={night} onOpen={setSheet} />}
    >
      {closing.error && <ErrorNote>{closing.error}</ErrorNote>}

      {allSquare && (
        <section className="rounded-3xl bg-panel p-5">
          <h2 className="text-lg font-semibold tracking-tight">The money adds up</h2>
          <p className="mt-0.5 text-[15px] text-muted">
            Everybody has cashed out.{!night.is_host && " The host can close the night now."}
          </p>
          {night.is_host && (
            <button
              type="button"
              onClick={() => close()}
              disabled={closing.busy}
              className={`${PRIMARY} mt-4 w-full`}
            >
              Close the night
            </button>
          )}
        </section>
      )}

      <MyNight
        night={night}
        me={me}
        write={write}
        mainAction={!(allSquare && night.is_host)}
        onEdit={() => me && setSheet(me)}
        onCashOut={() => setSheet("cash out")}
      />

      {night.players.length > 0 && (
        <section id="players">
          <h2 className="mb-1 font-semibold">Players</h2>
          <ul className="-mx-2">
            {night.players.map((p) => {
              const line = (
                <PlayerLine
                  player={p}
                  currency={night.currency}
                  note={
                    night.is_host && p.cash_out !== null && !p.confirmed && !p.is_guest
                      ? "not confirmed"
                      : undefined
                  }
                />
              );
              return (
                <li key={p.user_id}>
                  {night.is_host || p.is_me ? (
                    <button
                      type="button"
                      onClick={() => setSheet(p)}
                      className="flex w-full items-center gap-3 rounded-2xl px-2 py-2.5 text-left transition hover:bg-panel"
                    >
                      {line}
                    </button>
                  ) : (
                    <div className="flex items-center gap-3 px-2 py-2.5">{line}</div>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <Expenses night={night} />

      {night.is_host && !allSquare && (
        <button
          type="button"
          onClick={() => (canClose ? close() : setSheet("close anyway"))}
          disabled={closing.busy}
          className={SECONDARY}
        >
          Close the night
        </button>
      )}
      <TournamentLink nightId={night.id} />

      {sheet === "cash out" && me ? (
        <Sheet title="Cash out" onClose={dismiss}>
          <CashOutForm night={night} player={me} write={write} onSaved={dismiss} focus />
        </Sheet>
      ) : sheet === "add player" ? (
        <AddPlayerSheet night={night} refresh={refresh} onPick={setSheet} onClose={dismiss} />
      ) : sheet === "close anyway" ? (
        <CloseSheet
          night={night}
          playing={playing}
          busy={closing.busy}
          onPick={setSheet}
          onConfirm={() => close({ anyway: true })}
          onClose={dismiss}
        />
      ) : sheet && typeof sheet === "object" ? (
        <PlayerSheet
          key={sheet.user_id}
          night={night}
          person={sheet}
          isMe={sheet.user_id === me?.user_id}
          write={write}
          onClose={dismiss}
        />
      ) : null}
    </ClothScreen>
  );
}

/** Everybody who plays tonight, with me in front. I have a seat before I buy in, too. */
function Table({ night, onOpen }: { night: Night; onOpen: (sheet: OpenSheet) => void }) {
  const myId = useUserId();
  const players = new Map(night.players.map((p) => [p.user_id, p]));
  const waitingMe = night.members.filter((m) => m.user_id === myId && !players.has(myId));
  const people = fromMySeat(inSeatOrder([...night.players, ...waitingMe], night.members), myId);
  const { seated, standing } = fitIn(people, night.is_host ? MAX_SEATS - 1 : MAX_SEATS);

  const seats: TableSeat[] = seated.map((person) => {
    const player = players.get(person.user_id);
    const mine = person.user_id === myId;
    return {
      key: person.user_id,
      chip: (
        <Chip
          id={person.user_id}
          name={person.display_name}
          size={SEAT_CHIP}
          className={player?.cash_out === null ? "" : "opacity-45"}
        />
      ),
      label: (
        <>
          <bdi className="max-w-full truncate">{mine ? "You" : person.display_name}</bdi>
          {player && (
            <span className="font-medium text-ivory/80">
              {player.net === null
                ? formatMinor(player.buy_in_total, night.currency)
                : netLabel(player.net, night.currency)}
            </span>
          )}
        </>
      ),
      ...(player &&
        (mine || night.is_host) && { action: "open numbers", onClick: () => onOpen(player) }),
    };
  });
  if (standing > 0) {
    seats.push({
      key: "more",
      chip: <CrowdChip count={standing} />,
      label: "More",
      action: "players",
      href: "#players",
    });
  }
  if (night.is_host) {
    seats.push({
      key: "add",
      chip: <EmptySeat size={SEAT_CHIP} />,
      label: "Add",
      action: "a player",
      onClick: () => onOpen("add player"),
    });
  }

  return (
    <PokerTable felt={clothFor(night.group_id).felt} seats={seats}>
      <OnTheTable night={night} />
    </PokerTable>
  );
}

function OnTheTable({ night }: { night: Night }) {
  const left = night.total_buy_ins - night.total_cash_outs;
  const everyoneOut = night.players.length > 0 && night.players.every((p) => p.cash_out !== null);
  if (everyoneOut && left === 0) {
    return (
      <>
        <Icon name="check" size={48} />
        <span className="text-[max(15px,4.6cqw)] font-semibold">All square</span>
      </>
    );
  }
  return (
    <TableAmount
      caption={left < 0 ? "too much cashed out" : everyoneOut ? "still missing" : "on the table"}
    >
      {formatMinor(Math.abs(left), night.currency)}
    </TableAmount>
  );
}

function MyNight({
  night,
  me,
  write,
  mainAction,
  onEdit,
  onCashOut,
}: {
  night: Night;
  me: Player | undefined;
  write: Write;
  /** Whether buying in is the one main thing to do on the screen. */
  mainAction: boolean;
  onEdit: () => void;
  onCashOut: () => void;
}) {
  const logHand = (
    <Link href={`/app/sessions/${night.id}/log-hand`} className={SECONDARY}>
      Log a hand
    </Link>
  );

  if (me && me.net !== null) {
    return (
      <MyResult night={night} me={me} net={me.net} write={write} onEdit={onEdit}>
        {logHand}
      </MyResult>
    );
  }

  return (
    <section>
      <div className="mb-3 flex min-h-11 items-center justify-between gap-3">
        <h2 className="flex items-center text-lg font-semibold tracking-tight">
          {me ? `You're in for ${formatMinor(me.buy_in_total, night.currency)}` : "Are you in?"}
          {me && (
            <button
              type="button"
              onClick={onEdit}
              aria-label="Correct your buy-ins"
              className={`${ICON} text-muted`}
            >
              <Icon name="pencil" size={18} />
            </button>
          )}
        </h2>
        <Timer since={night.started_at} />
      </div>
      <BuyInForm
        night={night}
        write={write}
        verb={me ? "Rebuy" : "Buy in"}
        look={mainAction ? PRIMARY : SECONDARY}
      />
      <div className={`mt-3 grid gap-3 ${me ? "grid-cols-2" : ""}`}>
        {me && (
          <button type="button" onClick={onCashOut} className={SECONDARY}>
            Cash out
          </button>
        )}
        {logHand}
      </div>
    </section>
  );
}

/** Most nights are cash games. For the others there is a clock, on the phone that starts it. */
function TournamentLink({ nightId }: { nightId: string }) {
  const [tournament] = useTournament(nightId);
  return (
    <Link href={`/app/sessions/${nightId}/tournament`} className={tournament ? SECONDARY : QUIET}>
      {tournament ? "Back to the tournament clock" : "Playing a tournament? Start the clock"}
    </Link>
  );
}

/** How long tonight's game has been going. */
function Timer({ since }: { since: string }) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(timer);
  }, []);
  return <span className="shrink-0 text-sm text-muted">{playedFor(since, now)}</span>;
}

/** How my night ended. Whoever entered it, I have the last word. */
function MyResult({
  night,
  me,
  net,
  write,
  onEdit,
  children,
}: {
  night: Night;
  me: Player;
  net: number;
  write: Write;
  onEdit: () => void;
  children: React.ReactNode;
}) {
  const { run, busy, error } = useAction();
  return (
    <section>
      <h2 className="text-lg font-semibold tracking-tight">
        Your night:{" "}
        <span className={netClass(net)}>{net === 0 ? "even" : netLabel(net, night.currency)}</span>
      </h2>
      <p className="mt-0.5 mb-4 text-[15px] text-muted">
        In for {formatMinor(me.buy_in_total, night.currency)}, out with{" "}
        {formatMinor(me.cash_out!, night.currency)}
        {!me.confirmed && ". The host entered this. Is it right?"}
      </p>
      {error && (
        <div className="mb-3">
          <ErrorNote>{error}</ErrorNote>
        </div>
      )}
      <div className="grid grid-cols-2 gap-3 *:nth-3:col-span-2">
        {!me.confirmed && (
          <button
            type="button"
            disabled={busy}
            onClick={() => run(() => write("POST", `/sessions/${night.id}/confirm`))}
            className={SECONDARY}
          >
            <Icon name="check" size={18} /> That&apos;s right
          </button>
        )}
        <button type="button" onClick={onEdit} className={SECONDARY}>
          Change
        </button>
        {children}
      </div>
    </section>
  );
}

function CloseSheet({
  night,
  playing,
  busy,
  onPick,
  onConfirm,
  onClose,
}: {
  night: Night;
  playing: Player[];
  busy: boolean;
  onPick: (player: Player) => void;
  onConfirm: () => void;
  onClose: () => void;
}) {
  const off = formatMinor(Math.abs(night.balance), night.currency);
  return (
    <Sheet
      title={playing.length > 0 ? "Not everybody has cashed out" : "The money doesn't add up"}
      onClose={onClose}
    >
      {playing.length > 0 ? (
        <>
          <p className="text-[15px] text-muted">Tap a player to enter what their chips are worth.</p>
          <ul className="-mx-2 my-3">
            {playing.map((p) => (
              <li key={p.user_id}>
                <button
                  type="button"
                  onClick={() => onPick(p)}
                  className="flex w-full items-center gap-3 rounded-2xl px-2 py-2 text-left transition hover:bg-raised"
                >
                  <PlayerLine player={p} currency={night.currency} />
                  <Icon name="next" size={18} className="text-faint" />
                </button>
              </li>
            ))}
          </ul>
          <p className="mb-4 text-[15px] text-muted">
            If you close now, these players get no result, and the payments won&apos;t add up.
          </p>
        </>
      ) : (
        <p className="mb-5 text-[15px] text-muted">
          {night.balance > 0
            ? `${off} more was cashed out than bought in.`
            : `${off} that was bought in is missing.`}{" "}
          Count the chips again, or close the night the way it is.
        </p>
      )}
      <button type="button" onClick={onConfirm} disabled={busy} className={`${SECONDARY} w-full`}>
        Close anyway
      </button>
    </Sheet>
  );
}
