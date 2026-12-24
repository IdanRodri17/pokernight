"use client";

import Link from "next/link";
import { useState } from "react";

import {
  type Level,
  STACKS,
  blinds,
  chips,
  duration,
  levelNumber,
  suggestBlinds,
  totalMinutes,
} from "@/lib/blinds";
import { ICON, PRIMARY, QUIET } from "@/lib/button";
import { allowSound } from "@/lib/chime";
import { Field, INPUT } from "@/lib/field";
import { Icon } from "@/lib/icons";
import { type Back, Screen } from "@/lib/screen";
import { Segments } from "@/lib/segments";
import { useApi } from "@/lib/use-api";

import type { Night } from "../night";
import { BlindsSheet, type SavedBlinds } from "./blinds-sheet";

const HOURS = ["1", "2", "3", "4", "5"] as const;
const TONIGHT = "tonight"; // blinds made for this evening
const CHANGED = "changed"; // the same, but changed by hand

/** How do we play? One tap starts it; everything else has a good answer already. */
export function Setup({
  night,
  back,
  onStart,
}: {
  night: Night;
  back: Back;
  onStart: (levels: Level[]) => void;
}) {
  const structures = useApi<SavedBlinds[]>(`/groups/${night.group_id}/blind-structures`);
  const saved = structures.data ?? [];
  const [choice, setChoice] = useState(TONIGHT); // or the id of saved blinds
  const [changed, setChanged] = useState<Level[]>([]);
  const [editing, setEditing] = useState(false);

  const everybody = night.players.length > 1 ? night.players.length : night.members.length;
  const [counted, setCounted] = useState<number | null>(null);
  const players = counted ?? Math.min(Math.max(everybody, 2), 30);
  const [stack, setStack] = useState(5000);
  const [hours, setHours] = useState<(typeof HOURS)[number]>("3");

  const tonight = suggestBlinds({ players, stack, hours: Number(hours) });
  const mine = saved.find((s) => s.id === choice);
  const levels = mine?.levels ?? (choice === CHANGED ? changed : tonight.levels);
  const suggested = !mine && choice !== CHANGED;

  return (
    <Screen title="Tournament" back={back}>
      {(saved.length > 0 || choice === CHANGED) && (
        <Field label="Blinds">
          <select value={choice} onChange={(e) => setChoice(e.target.value)} className={INPUT}>
            <option value={TONIGHT}>Made for tonight</option>
            {choice === CHANGED && <option value={CHANGED}>My own</option>}
            {saved.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </Field>
      )}

      {suggested && (
        <section className="flex flex-col gap-4 rounded-3xl bg-panel p-5">
          <div className="flex items-center justify-between">
            <span className="font-medium">Players</span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setCounted(players - 1)}
                disabled={players <= 2}
                aria-label="One player less"
                className={`${ICON} bg-raised`}
              >
                <Icon name="minus" size={20} />
              </button>
              <output className="w-11 text-center text-xl font-semibold tabular-nums">{players}</output>
              <button
                type="button"
                onClick={() => setCounted(players + 1)}
                disabled={players >= 30}
                aria-label="One player more"
                className={`${ICON} bg-raised`}
              >
                <Icon name="plus" size={20} />
              </button>
            </div>
          </div>
          <div>
            <p className="mb-1.5 text-sm font-medium text-muted">Hours to play</p>
            <Segments
              label="Hours to play"
              options={HOURS.map((h) => ({ key: h, label: h }))}
              value={hours}
              onChange={setHours}
            />
          </div>
          <Field label="Chips for each player">
            <select
              value={stack}
              onChange={(e) => setStack(Number(e.target.value))}
              className={INPUT}
            >
              {STACKS.map((s) => (
                <option key={s} value={s}>
                  {chips(s)}
                </option>
              ))}
            </select>
          </Field>
        </section>
      )}

      <section>
        <p className="mb-4 px-1 text-[15px] text-muted">
          {suggested
            ? `Somebody should win after about ${duration(tonight.minutes)}, around ${timeIn(tonight.minutes)}.`
            : `${duration(totalMinutes(levels))} in all.`}{" "}
          The clock runs on this phone, so leave it on the table.
        </p>
        <button
          type="button"
          onClick={() => {
            allowSound();
            onStart(levels);
          }}
          className={`${PRIMARY} w-full`}
        >
          Start the clock
        </button>
        <Link href={`${back.href}/tournament/prizes`} className={`${QUIET} mt-2 w-full`}>
          Already played? Give out the prizes
        </Link>
      </section>

      <section>
        <div className="mb-1 flex items-center justify-between">
          <h2 className="font-semibold">The blinds</h2>
          <button type="button" onClick={() => setEditing(true)} className={`${QUIET} -mr-3`}>
            <Icon name="pencil" size={18} /> Change
          </button>
        </div>
        <LevelList levels={levels} />
      </section>

      {editing && (
        <BlindsSheet
          levels={levels}
          saved={mine}
          keepAt={night.is_host ? night.group_id : null}
          onUse={(next) => {
            setChanged(next);
            setChoice(CHANGED);
            setEditing(false);
          }}
          onSaved={async (next) => {
            await structures.mutate();
            setChoice(next?.id ?? TONIGHT);
            setEditing(false);
          }}
          onClose={() => setEditing(false)}
        />
      )}
    </Screen>
  );
}

/** What time it is after so many minutes, e.g. "23:40" or "11:40 PM". */
const timeIn = (minutes: number) =>
  new Date(Date.now() + minutes * 60_000).toLocaleTimeString([], {
    hour: "numeric",
    minute: "2-digit",
  });

function LevelList({ levels }: { levels: Level[] }) {
  return (
    <ol className="divide-y divide-white/8">
      {levels.map((level, i) => (
        <li key={i} className="flex min-h-11 items-center gap-3 px-1 tabular-nums">
          {level.is_break ? (
            <span className="flex-1 text-muted">Break</span>
          ) : (
            <>
              <span className="w-6 text-sm text-faint">{levelNumber(levels, i)}</span>
              <span className="flex-1 font-medium">
                {blinds(level)}
                {level.ante > 0 && (
                  <span className="text-sm font-normal text-muted"> ante {chips(level.ante)}</span>
                )}
              </span>
            </>
          )}
          <span className="text-sm text-muted">{level.duration_min} min</span>
        </li>
      ))}
    </ol>
  );
}
