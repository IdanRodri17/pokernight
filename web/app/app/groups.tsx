"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { PRIMARY, SECONDARY } from "@/lib/button";
import { ChipColors, ChipRow } from "@/lib/chip";
import { CURRENCIES } from "@/lib/currencies";
import { Field, INPUT } from "@/lib/field";
import { formatMinor } from "@/lib/money";
import { Name } from "@/lib/name";
import { Oval } from "@/lib/oval";
import { clothFor } from "@/lib/palette";
import { type Person, fromMySeat } from "@/lib/people";
import { Sheet } from "@/lib/sheet";
import { Empty, ErrorNote, Loading } from "@/lib/states";
import { useAction, useApi, useApiSend } from "@/lib/use-api";
import { useMyCurrency } from "@/lib/use-my-currency";
import { useUserId } from "@/lib/use-user-id";

import { SeasonalRecapCard } from "./recap/recap-card";

type Group = {
  id: string;
  name: string;
  currency: string;
  players: Person[];
  my_net_this_year: number | null;
  open_session_id: string | null;
};

/** The invite code, also from a whole link or the message it came in. */
const codeFrom = (text: string) =>
  (text.match(/\/join\/([^/?#\s]+)/)?.[1] ?? text.trim()).slice(0, 16).toUpperCase();

/** In code a "group", to the players a table. */
export function Groups() {
  const { data: groups, error } = useApi<Group[]>("/groups");
  const [sheet, setSheet] = useState<"start" | "join" | null>(null);

  if (error) return <ErrorNote>{error.message}</ErrorNote>;
  if (!groups) return <Loading />;

  const actions = (primary: boolean) => (
    <div className="flex gap-2.5 lg:max-w-md">
      <button
        type="button"
        onClick={() => setSheet("start")}
        className={`${primary ? PRIMARY : SECONDARY} flex-1`}
      >
        Start a table
      </button>
      <button type="button" onClick={() => setSheet("join")} className={`${SECONDARY} flex-1`}>
        Join with a code
      </button>
    </div>
  );

  return (
    <>
      {groups.map(
        (g) =>
          g.open_session_id && (
            <section
              key={g.id}
              className="flex flex-wrap items-center gap-x-4 gap-y-3 rounded-3xl bg-panel py-4 pr-4 pl-5"
            >
              <div className="min-w-32 flex-999">
                <h2 className="font-semibold">
                  <Name>{g.name}</Name>
                </h2>
                <p className="flex items-center gap-2 text-[15px] text-muted">
                  <span className="size-2 rounded-full bg-up" /> Playing now
                </p>
              </div>
              <Link href={`/app/sessions/${g.open_session_id}`} className={`${PRIMARY} grow`}>
                Open the night
              </Link>
            </section>
          ),
      )}

      <SeasonalRecapCard />

      {groups.length === 0 ? (
        <Empty title="Where do you play?">
          Start a table for your friends, or join theirs with the code they send you.
          <div className="mt-5">{actions(true)}</div>
        </Empty>
      ) : (
        <section>
          <h2 className="mb-2.5 px-1 font-semibold lg:sr-only">Your tables</h2>
          <ul className={`grid grid-cols-1 gap-3 lg:gap-4 ${groups.length > 3 ? "" : "lg:grid-cols-2"}`}>
            {groups.map((g) => (
              <li key={g.id}>
                <TableCard group={g} small={groups.length > 3} />
              </li>
            ))}
          </ul>
          <div className="mt-4">{actions(false)}</div>
        </section>
      )}

      {sheet === "start" && <StartSheet onClose={() => setSheet(null)} />}
      {sheet === "join" && <JoinSheet onClose={() => setSheet(null)} />}
    </>
  );
}

function standing({ my_net_this_year: net, currency, players }: Group): string {
  if (net === null) {
    return players.length > 1 ? "No results of yours this year yet" : "Invite your friends to sit down";
  }
  if (net === 0) return "You're even this year";
  return `You're ${net > 0 ? "up" : "down"} ${formatMinor(Math.abs(net), currency)} this year`;
}

function TableCard({ group, small }: { group: Group; small: boolean }) {
  const myId = useUserId();
  const people = fromMySeat(group.players, myId);
  const text = (
    <div className="min-w-0 flex-1">
      <h3 className={`font-bold tracking-tight ${small ? "text-lg" : "text-[25px]"}`}>
        <Name>{group.name}</Name>
      </h3>
      <p className="truncate text-[15px] text-ivory/90">{standing(group)}</p>
    </div>
  );

  return (
    <Link
      href={`/app/groups/${group.id}`}
      className={`cloth block transition hover:brightness-110 active:scale-[0.985] ${small ? "rounded-3xl" : "rounded-[28px]"}`}
      style={{ "--cloth": clothFor(group.id).background } as React.CSSProperties}
    >
      <ChipColors ids={group.players.map((p) => p.user_id)}>
        {small ? (
          <div className="flex items-center gap-3 px-5 py-4">
            {text}
            <ChipRow people={people} size={32} max={4} />
          </div>
        ) : (
          <div className="px-5 pt-2 pb-[18px]">
            <Oval people={people} />
            <div className="mt-3">{text}</div>
          </div>
        )}
      </ChipColors>
    </Link>
  );
}

function StartSheet({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const send = useApiSend();
  const { run, busy, error } = useAction();
  const mine = useMyCurrency();
  const [name, setName] = useState("");
  const [currency, setCurrency] = useState<string | null>(null);

  function start(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    run(async () => {
      const group = await send<Group>("POST", "/groups", {
        name: name.trim(),
        currency: currency ?? mine,
      });
      router.push(`/app/groups/${group.id}`);
    });
  }

  return (
    <Sheet title="Start a table" onClose={onClose}>
      <form onSubmit={start} className="flex flex-col gap-4">
        <Field label="Name">
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Thursday Night"
            maxLength={80}
            data-focus
            className={INPUT}
          />
        </Field>
        <Field label="You play for">
          <select
            value={currency ?? mine}
            onChange={(e) => setCurrency(e.target.value)}
            className={INPUT}
          >
            {CURRENCIES.map((c) => (
              <option key={c.code} value={c.code}>
                {c.label}
              </option>
            ))}
          </select>
        </Field>
        {error && <ErrorNote>{error}</ErrorNote>}
        <button type="submit" disabled={busy || !name.trim()} className={PRIMARY}>
          Start the table
        </button>
      </form>
    </Sheet>
  );
}

function JoinSheet({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const send = useApiSend();
  const { run, busy, error } = useAction();
  const [code, setCode] = useState("");

  function join(e: React.FormEvent) {
    e.preventDefault();
    if (!code.trim()) return;
    run(async () => {
      const group = await send<Group>("POST", "/groups/join", { invite_code: code.trim() });
      router.push(`/app/groups/${group.id}`);
    });
  }

  return (
    <Sheet title="Join a table" onClose={onClose}>
      <form onSubmit={join} className="flex flex-col gap-4">
        <Field
          label="Invite code or link"
          hint="Whoever invited you finds it on their table, under Invite."
        >
          <input
            value={code}
            onChange={(e) => setCode(codeFrom(e.target.value))}
            data-focus
            autoCapitalize="characters"
            autoComplete="off"
            className={`${INPUT} text-center text-2xl font-semibold tracking-[0.3em]`}
          />
        </Field>
        {error && <ErrorNote>{error}</ErrorNote>}
        <button type="submit" disabled={busy || !code.trim()} className={PRIMARY}>
          Join
        </button>
      </form>
    </Sheet>
  );
}
