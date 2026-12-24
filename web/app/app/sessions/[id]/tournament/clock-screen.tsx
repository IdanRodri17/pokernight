"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import { type Level, blinds, chips, levelNumber } from "@/lib/blinds";
import { DANGER, ICON, ON_CLOTH, PRIMARY, SECONDARY } from "@/lib/button";
import { allowSound, chime } from "@/lib/chime";
import {
  backOnClock,
  changeLevels,
  countdown,
  nextOnClock,
  pauseClock,
  readClock,
  resumeClock,
  untilBreak,
} from "@/lib/clock";
import { Icon } from "@/lib/icons";
import { formatMinor } from "@/lib/money";
import { Name } from "@/lib/name";
import { clothFor } from "@/lib/palette";
import type { Back } from "@/lib/screen";
import { Sheet } from "@/lib/sheet";
import { Toggle } from "@/lib/toggle";
import { useAwake } from "@/lib/use-awake";
import { WinnerCard } from "@/lib/winner-card";

import type { Night } from "../night";
import { BlindsSheet } from "./blinds-sheet";
import { Dial } from "./dial";
import { OutSheet } from "./out-sheet";
import { type Tournament, finishers } from "./tournament";

/** The clock the whole table looks at: propped up on a phone, or on a laptop next to the
 *  chips. In portrait the blinds are below the time, in landscape next to it. */
export function ClockScreen({
  tournament,
  night,
  back,
  onChange,
  onStop,
}: {
  tournament: Tournament;
  /** Missing while there is no connection: the clock can do without. */
  night: Night | undefined;
  back: Back;
  onChange: (tournament: Tournament) => void;
  onStop: () => void;
}) {
  const { clock, out, silent, table } = tournament;
  const [sheet, setSheet] = useState<"menu" | "blinds" | "out" | "stop" | null>(null);
  const running = clock.since !== null;
  const now = useNow(running);
  const at = readClock(clock, now);
  const level = clock.levels[at.index];

  const players = night?.players ?? [];
  const finished = finishers(players, out);
  const winner = players.length > 1 ? finished[0] : null;
  const left = players.length - finished.filter((p) => p && p !== winner).length;

  useAwake(running);
  useAlerts(at.index, at.left, level.is_break, running && !silent);

  const setClock = (next: Tournament["clock"]) => onChange({ ...tournament, clock: next });
  const toggle = () => {
    allowSound();
    setClock(running ? pauseClock(clock, Date.now()) : resumeClock(clock, Date.now()));
  };

  return (
    <div
      onPointerDown={allowSound}
      className="cloth flex min-h-dvh flex-col pt-[env(safe-area-inset-top)] pb-[max(env(safe-area-inset-bottom),1.25rem)] [--dial:min(84vw,100dvh_-_23rem)] [--line:88vw] landscape:[--dial:min(44vw,72dvh)] landscape:[--line:46vw]"
      style={{ "--cloth": clothFor(table.id).background } as React.CSSProperties}
    >
      <header className="grid min-h-14 grid-cols-[2.75rem_1fr_2.75rem] items-center gap-1 px-2 pt-1">
        <Link href={back.href} aria-label={back.label} className={ICON}>
          <Icon name="back" />
        </Link>
        <h1 className="flex justify-center font-semibold">
          <Name>{table.name}</Name>
        </h1>
        <button
          type="button"
          onClick={() => setSheet("menu")}
          aria-label="More about this tournament"
          className={ICON}
        >
          <Icon name="more" />
        </button>
      </header>

      <main className="flex flex-1 flex-col items-center justify-evenly gap-5 px-5 landscape:flex-row landscape:gap-4">
        {winner ? (
          <div className="w-full max-w-md">
            <WinnerCard
              id={winner.user_id}
              name={winner.display_name}
              line={
                <>
                  <bdi>{winner.is_me ? "You" : winner.display_name}</bdi>{" "}
                  {winner.is_me ? "win" : "wins"} the tournament
                </>
              }
              result={`1st of ${players.length}`}
            />
          </div>
        ) : (
          <Dial left={at.left / (level.duration_min * 60_000)}>
            <p className="text-[calc(var(--dial)*0.065)] font-medium text-ivory/80">
              {level.is_break ? "Break" : `Level ${levelNumber(clock.levels, at.index)}`}
            </p>
            <p
              role="timer"
              className={`text-[calc(var(--dial)*0.25)] leading-none font-bold tracking-tight tabular-nums ${
                running && at.left > 0 && at.left <= 10_000 ? "animate-pulse" : ""
              } ${running ? "" : "opacity-60"}`}
            >
              {countdown(at.left)}
            </p>
            <p className="min-h-[1.5em] text-[calc(var(--dial)*0.05)] text-ivory/80">
              {!running && "Paused"}
            </p>
          </Dial>
        )}

        <div className="flex w-full flex-col items-center gap-6 text-center landscape:w-auto landscape:min-w-0 landscape:flex-1">
          {winner ? (
            <Link href={`${back.href}/tournament/prizes`} className={PRIMARY}>
              {night?.is_host ? "Give out the prizes" : "See the prizes"}
            </Link>
          ) : (
            <>
              <Blinds levels={clock.levels} at={at} />
              <div className="flex items-center gap-4">
                <button
                  type="button"
                  onClick={() => setClock(backOnClock(clock, Date.now()))}
                  aria-label="Back a level"
                  className={`${ON_CLOTH} size-14 px-0!`}
                >
                  <Icon name="back" />
                </button>
                <button type="button" onClick={toggle} className={`${PRIMARY} min-w-36`}>
                  {running ? "Pause" : "Go on"}
                </button>
                <button
                  type="button"
                  onClick={() => setClock(nextOnClock(clock, Date.now()))}
                  disabled={at.index === clock.levels.length - 1}
                  aria-label="Next level"
                  className={`${ON_CLOTH} size-14 px-0!`}
                >
                  <Icon name="next" />
                </button>
              </div>
            </>
          )}
          {night && players.length > 1 && (
            <button type="button" onClick={() => setSheet("out")} className={ON_CLOTH}>
              {left} of {players.length} left, {formatMinor(night.total_buy_ins, night.currency)} in
              the pot
            </button>
          )}
        </div>
      </main>

      {sheet === "out" && night ? (
        <OutSheet
          players={players}
          out={out}
          onChange={(next) => {
            const over = next.length === players.length - 1;
            const time = over ? pauseClock(clock, Date.now()) : clock;
            onChange({ ...tournament, out: next, clock: time });
          }}
          onClose={() => setSheet(null)}
        />
      ) : sheet === "blinds" ? (
        <BlindsSheet
          levels={clock.levels}
          onUse={(levels) => {
            setClock(changeLevels(clock, levels, Date.now()));
            setSheet(null);
          }}
          onClose={() => setSheet(null)}
        />
      ) : sheet === "menu" ? (
        <Sheet title="Tournament" onClose={() => setSheet(null)}>
          <div className="flex flex-col gap-3">
            <div className="-mx-4">
              <Toggle
                checked={!silent}
                onChange={(on) => onChange({ ...tournament, silent: !on })}
              >
                Sound
              </Toggle>
              <FullScreen />
            </div>
            <button type="button" onClick={() => setSheet("blinds")} className={SECONDARY}>
              Change the blinds
            </button>
            {night && (
              <Link href={`${back.href}/tournament/prizes`} className={SECONDARY}>
                Prizes
              </Link>
            )}
            <button type="button" onClick={() => setSheet("stop")} className={SECONDARY}>
              Stop the tournament
            </button>
          </div>
        </Sheet>
      ) : sheet === "stop" ? (
        <Sheet title="Stop the tournament?" onClose={() => setSheet(null)}>
          <p className="mb-5 text-muted">
            The time, and who is out, will be forgotten. The buy-ins stay.
          </p>
          <div className="grid grid-cols-2 gap-3">
            <button type="button" onClick={() => setSheet(null)} className={SECONDARY}>
              Keep playing
            </button>
            <button type="button" onClick={onStop} className={DANGER}>
              Stop it
            </button>
          </div>
        </Sheet>
      ) : null}
    </div>
  );
}

/** The time, several times a second while the clock runs. */
function useNow(running: boolean): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => setNow(Date.now()), 200);
    return () => clearInterval(timer);
  }, [running]);
  return now;
}

/** Nobody looks at the clock during a hand, so it speaks up: a minute before the blinds go
 *  up, and when they do. */
function useAlerts(index: number, left: number, isBreak: boolean, on: boolean) {
  const lastMinute = left <= 60_000;
  const before = useRef({ index, lastMinute });
  useEffect(() => {
    const was = before.current;
    before.current = { index, lastMinute };
    if (!on) return;
    if (index > was.index) chime(isBreak ? "break" : "blinds");
    else if (index === was.index && lastMinute && !was.lastMinute) chime("minute");
  }, [index, lastMinute, isBreak, on]);
}

function Blinds({ levels, at }: { levels: Level[]; at: { index: number; left: number } }) {
  const level = levels[at.index];
  const next = levels[at.index + 1];
  const toBreak = untilBreak(levels, at);
  const text = level.is_break ? (next ? blinds(next) : "") : blinds(level);
  return (
    <div>
      <p className="text-ivory/80">{level.is_break ? "After the break" : "Blinds"}</p>
      <p
        aria-live="polite"
        className="leading-tight font-bold tracking-tight whitespace-nowrap tabular-nums"
        // As large as fits on the line.
        style={{ fontSize: `min(calc(var(--dial) * 0.24), calc(var(--line) / ${0.58 * text.length}))` }}
      >
        {text}
      </p>
      {level.ante > 0 && <p className="text-xl font-semibold">Ante {chips(level.ante)}</p>}
      <p className="mt-1 text-ivory/80">
        {!next ? (
          "This is the last level"
        ) : level.is_break ? null : next.is_break ? (
          `Then a break of ${next.duration_min} minutes`
        ) : (
          <>
            Then <span className="font-semibold text-ivory">{blinds(next)}</span>
            {toBreak !== null && `, break in ${Math.ceil(toBreak / 60_000)} min`}
          </>
        )}
      </p>
    </div>
  );
}

/** Without the browser around it, where the browser allows that. An iPhone doesn't. */
function FullScreen() {
  const [on, setOn] = useState(() => document.fullscreenElement !== null);
  useEffect(() => {
    const update = () => setOn(document.fullscreenElement !== null);
    document.addEventListener("fullscreenchange", update);
    return () => document.removeEventListener("fullscreenchange", update);
  }, []);
  if (!document.fullscreenEnabled) return null;
  return (
    <Toggle
      checked={on}
      onChange={(wanted) =>
        void (wanted ? document.documentElement.requestFullscreen() : document.exitFullscreen())
      }
    >
      Full screen
    </Toggle>
  );
}
