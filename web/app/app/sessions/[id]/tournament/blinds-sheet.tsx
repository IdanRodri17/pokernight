"use client";

import { useState } from "react";

import { type Level, aBreak, levelNumber, nextLevel } from "@/lib/blinds";
import { DANGER, ICON, PRIMARY, SMALL } from "@/lib/button";
import { Field, INPUT } from "@/lib/field";
import { Icon } from "@/lib/icons";
import { Sheet } from "@/lib/sheet";
import { ErrorNote } from "@/lib/states";
import { useAction, useApiSend } from "@/lib/use-api";

export type SavedBlinds = { id: string; name: string; levels: Level[] };

/** What is in the fields: text, so that a field can be empty while somebody types. */
type Row = { key: number; is_break: boolean; small: string; big: string; ante: string; minutes: string };

let keys = 0;
const toRow = (level: Level): Row => ({
  key: keys++,
  is_break: level.is_break,
  small: String(level.small_blind),
  big: String(level.big_blind),
  ante: level.ante ? String(level.ante) : "",
  minutes: String(level.duration_min),
});

const toLevel = (row: Row): Level => ({
  is_break: row.is_break,
  small_blind: Number(row.small),
  big_blind: Number(row.big),
  ante: Number(row.ante),
  duration_min: Number(row.minutes),
});

const works = ({ is_break, small_blind, big_blind, ante, duration_min }: Level) =>
  Number.isInteger(duration_min) &&
  duration_min >= 1 &&
  duration_min <= 240 &&
  (is_break ||
    ([small_blind, big_blind, ante].every(Number.isInteger) &&
      small_blind > 0 &&
      small_blind <= big_blind));

const digits = (text: string) => text.replace(/\D/g, "").slice(0, 7);

/** Change the blinds, and keep them for next time if you like. */
export function BlindsSheet({
  levels,
  saved,
  keepAt = null,
  onUse,
  onSaved,
  onClose,
}: {
  levels: Level[];
  /** The saved blinds that are being changed, if they are. */
  saved?: SavedBlinds;
  /** The table that can keep them, for its host. */
  keepAt?: string | null;
  onUse: (levels: Level[]) => void;
  /** After they were saved, or deleted: then there is nothing. */
  onSaved?: (saved: SavedBlinds | null) => Promise<void>;
  onClose: () => void;
}) {
  const send = useApiSend();
  const { run, busy, error } = useAction();
  const [rows, setRows] = useState(() => levels.map(toRow));
  const [name, setName] = useState(saved?.name ?? "");

  const next = rows.map(toLevel);
  const wrong = next.findIndex((level) => !works(level));
  const change = (key: number, fields: Partial<Row>) =>
    setRows(rows.map((row) => (row.key === key ? { ...row, ...fields } : row)));

  function save(e: React.FormEvent) {
    e.preventDefault();
    if (!keepAt || !onSaved || !name.trim()) return onUse(next);
    run(async () => {
      const body = { name: name.trim(), levels: next };
      await onSaved(
        saved
          ? await send<SavedBlinds>("PUT", `/blind-structures/${saved.id}`, body)
          : await send<SavedBlinds>("POST", `/groups/${keepAt}/blind-structures`, body),
      );
    });
  }

  const cell = `${INPUT} px-1.5! py-2! text-center tabular-nums`;
  return (
    <Sheet title="The blinds" onClose={onClose}>
      <form onSubmit={save} className="flex flex-col gap-5">
        <div className="grid grid-cols-[1.25rem_1.15fr_1.15fr_1fr_0.85fr_2.25rem] items-center gap-x-1.5 gap-y-2">
          {["", "Small", "Big", "Ante", "Min", ""].map((title, i) => (
            <span key={i} aria-hidden className="text-center text-sm text-muted">
              {title}
            </span>
          ))}
          {rows.map((row, i) => {
            const number = levelNumber(next, i);
            const label = row.is_break ? `Break after level ${number}` : `Level ${number}`;
            return (
              <div key={row.key} role="group" aria-label={label} className="contents">
                <span aria-hidden className="text-sm text-faint">
                  {!row.is_break && number}
                </span>
                {row.is_break ? (
                  <span className="col-span-3 pl-2 text-muted">Break</span>
                ) : (
                  <>
                    <input
                      aria-label="Small blind"
                      inputMode="numeric"
                      value={row.small}
                      onChange={(e) => {
                        const small = digits(e.target.value);
                        // The big blind is nearly always twice as much, so it moves along.
                        const doubled = Number(row.big) === 2 * Number(row.small);
                        change(row.key, {
                          small,
                          ...(doubled && { big: small && String(2 * Number(small)) }),
                        });
                      }}
                      className={cell}
                    />
                    <input
                      aria-label="Big blind"
                      inputMode="numeric"
                      value={row.big}
                      onChange={(e) => change(row.key, { big: digits(e.target.value) })}
                      className={cell}
                    />
                    <input
                      aria-label="Ante"
                      inputMode="numeric"
                      value={row.ante}
                      placeholder="0"
                      onChange={(e) => change(row.key, { ante: digits(e.target.value) })}
                      className={cell}
                    />
                  </>
                )}
                <input
                  aria-label="Minutes"
                  inputMode="numeric"
                  value={row.minutes}
                  onChange={(e) => change(row.key, { minutes: digits(e.target.value) })}
                  className={cell}
                />
                <button
                  type="button"
                  onClick={() => setRows(rows.filter((other) => other !== row))}
                  disabled={rows.length === 1}
                  aria-label={`Remove ${label}`}
                  className={`${ICON} size-9! text-muted`}
                >
                  <Icon name="close" size={16} />
                </button>
              </div>
            );
          })}
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setRows([...rows, toRow(nextLevel(next))])}
            className={SMALL}
          >
            <Icon name="plus" size={16} /> Level
          </button>
          <button
            type="button"
            onClick={() => setRows([...rows, toRow(aBreak())])}
            className={SMALL}
          >
            <Icon name="plus" size={16} /> Break
          </button>
        </div>

        {keepAt && (
          <Field
            label={saved ? "Name" : "Name them, to keep them for next time"}
            hint={!saved && "Without a name they are only for tonight."}
          >
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Our usual"
              maxLength={60}
              dir="auto"
              className={INPUT}
            />
          </Field>
        )}
        {wrong >= 0 && (
          <p role="status" className="text-[15px] text-muted">
            {next[wrong].is_break
              ? "A break takes between 1 and 240 minutes."
              : `Level ${levelNumber(next, wrong)}: the big blind can't be smaller than the small blind, and it takes between 1 and 240 minutes.`}
          </p>
        )}
        {error && <ErrorNote>{error}</ErrorNote>}
        <button type="submit" disabled={busy || wrong >= 0} className={PRIMARY}>
          {keepAt && name.trim() ? "Save and use" : "Use these blinds"}
        </button>
        {saved && keepAt && onSaved && (
          <button
            type="button"
            disabled={busy}
            onClick={() =>
              run(async () => {
                await send("DELETE", `/blind-structures/${saved.id}`);
                await onSaved(null);
              })
            }
            className={DANGER}
          >
            Delete these blinds
          </button>
        )}
      </form>
    </Sheet>
  );
}
