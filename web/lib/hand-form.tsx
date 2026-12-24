"use client";

import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { useState } from "react";

import { ON_CLOTH, PRIMARY, SMALL } from "@/lib/button";
import type { Slot } from "@/lib/card-slots";
import { DealPicker, DealTable } from "@/lib/deal-table";
import { Field, INPUT } from "@/lib/field";
import { GameChoice, type GameType } from "@/lib/games";
import { renumber, SeatChip, seatName } from "@/lib/hand-table";
import { Icon } from "@/lib/icons";
import { toInput, toMinor } from "@/lib/money";
import { MoneyInput } from "@/lib/money-input";
import { clothFor } from "@/lib/palette";
import type { Person } from "@/lib/people";
import { PhotoButton, PhotoDoubts, ReadingPhoto } from "@/lib/photo";
import { readPhoto } from "@/lib/read-photo";
import { type Back, ClothScreen } from "@/lib/screen";
import { ErrorNote } from "@/lib/states";
import { TAGS } from "@/lib/tags";
import { Toggle } from "@/lib/toggle";
import { useAction } from "@/lib/use-api";
import { useDeal } from "@/lib/use-deal";
import { useShowdown } from "@/lib/use-showdown";
import { WhoSheet } from "@/lib/who-sheet";

type Seat = { user_id: string | null; name: string };

export type HandPlayer = Seat & {
  hole_cards: string[];
  won: boolean;
  hand_description: string | null; // "Two Pair"
};

/** What people write down about a hand. */
export type HandDraft = {
  game_type: GameType;
  board: string[];
  players: HandPlayer[];
  tags: string[];
  pot: number | null;
  notes: string | null;
  winning_hand: string | null;
  location: string | null;
  saved_to_personal: boolean;
};

export const EMPTY_HAND: HandDraft = {
  game_type: "holdem",
  board: [],
  players: [],
  tags: [],
  pot: null,
  notes: null,
  winning_hand: null,
  location: null,
  saved_to_personal: false,
};

export const newPlayer = (name: string, user_id: string | null = null): HandPlayer => ({
  user_id,
  name,
  hole_cards: [],
  won: false,
  hand_description: null,
});

type PhotoReading = {
  board: string[];
  players: { hole_cards: string[] }[];
  quality: { ok: boolean; reasons: string[] };
};

/** Put the cards on the table, and the app says who won. */
export function HandForm({
  title,
  back,
  groupId,
  currency,
  people,
  start,
  save,
}: {
  title: string;
  back: Back;
  groupId: string | null; // the table it was played at; null for a hand of my own
  currency: string;
  people: Person[]; // who may have been in it; for a hand of my own nobody, only names
  start: HandDraft;
  save: (hand: HandDraft) => Promise<{ id: string }>;
}) {
  const router = useRouter();
  const { data: session } = useSession();
  const saving = useAction();
  const photo = useAction();
  const [doubts, setDoubts] = useState<string[] | null>(null); // about a blurry photo

  const deal = useDeal(
    { board: start.board, hands: start.players.map((p) => p.hole_cards) },
    { game: start.game_type, first: start.board.length ? null : { row: 0, index: 0 } },
  );
  const [seats, setSeats] = useState<Seat[]>(start.players);
  const [naming, setNaming] = useState<number | null>(null);

  // What was stored belongs to the cards it was stored with, and so does a winner
  // chosen by hand: other cards, and the showdown decides again.
  const cards = JSON.stringify([deal.game, deal.table]);
  const [stored] = useState({ cards, made: start.players.map((p) => p.hand_description) });
  const [chosen, setChosen] = useState(() =>
    start.players.some((p) => p.won) ? { cards, won: start.players.map((p) => p.won) } : null,
  );
  const showdown = useShowdown(deal);
  const byHand = chosen?.cards === cards;
  const won = byHand ? chosen.won : showdown.seats.map((seat) => seat?.won ?? false);
  const made = seats.map(
    (_, i) =>
      showdown.seats[i]?.hand_description ?? (cards === stored.cards ? stored.made[i] : null),
  );

  const winners = seats.filter((_, i) => won[i]);
  const result = winners.length > 1 ? "a split pot" : winners[0]?.name;
  const [before, setBefore] = useState<string>(); // the result when a card was corrected

  const [tags, setTags] = useState(start.tags);
  const [pot, setPot] = useState(start.pot === null ? "" : toInput(start.pot));
  const [location, setLocation] = useState(start.location ?? "");
  const [notes, setNotes] = useState(start.notes ?? "");
  const [keep, setKeep] = useState(start.saved_to_personal);
  const [invalid, setInvalid] = useState("");

  function select(slot: Slot) {
    if (!deal.slot) setBefore(result);
    deal.select(slot);
  }

  function changeGame(game: GameType) {
    if (!deal.slot) setBefore(result);
    setDoubts(null);
    deal.changeGame(game);
  }

  function readTable(file: File) {
    photo.run(async () => {
      const read = await readPhoto<PhotoReading>("/hands/detect", session?.accessToken, file);
      deal.replace({ board: read.board, hands: read.players.map((p) => p.hole_cards) });
      setSeats(read.players.map((_, i) => seats[i] ?? newPlayer(seatName(i))));
      setDoubts(read.quality.ok ? null : read.quality.reasons);
      setBefore(undefined);
    });
  }

  function takeOut(seat: number) {
    deal.removeHand(seat);
    setSeats(renumber(seats.filter((_, i) => i !== seat)));
    setBefore(undefined);
    setNaming(null);
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const amount = pot.trim() ? toMinor(pot) : null;
    if (pot.trim() && amount === null) {
      setInvalid("How big was the pot? For example 120.");
      return;
    }
    setInvalid("");
    const winningHands = new Set(made.filter((_, i) => won[i]));
    saving.run(async () => {
      const { id } = await save({
        game_type: deal.game,
        board: deal.table.board,
        players: seats.map((seat, i) => ({
          ...seat,
          hole_cards: deal.table.hands[i],
          won: won[i],
          hand_description: made[i],
        })),
        tags,
        pot: amount,
        notes: notes.trim() || null,
        winning_hand: winningHands.size === 1 ? [...winningHands][0] : null,
        location: location.trim() || null,
        saved_to_personal: keep,
      });
      router.replace(`/app/hands/${id}`);
    });
  }

  const seated = new Set(seats.map((seat) => seat.user_id));

  return (
    <ClothScreen
      cloth={clothFor(groupId ?? "personal")}
      title={title}
      subtitle={<GameChoice game={deal.game} onChange={changeGame} />}
      back={back}
      pinned={deal.slot !== null && !photo.busy}
      top={
        <DealTable
          deal={deal}
          onSelect={select}
          seats={seats.map((seat, i) => ({
            id: seat.user_id,
            name: seat.name,
            made: made[i],
            won: won[i],
            onName: () => setNaming(i),
          }))}
        >
          {!deal.full && (
            <button
              type="button"
              onClick={() => {
                setSeats([...seats, newPlayer(seatName(seats.length))]);
                deal.addHand();
              }}
              className={`${ON_CLOTH} self-center`}
            >
              <Icon name="plus" size={18} /> Add a player
            </button>
          )}
        </DealTable>
      }
    >
      {photo.busy ? (
        <ReadingPhoto />
      ) : (
        <>
          {photo.error && <ErrorNote>{photo.error}</ErrorNote>}
          {deal.slot ? (
            <DealPicker deal={deal} names={seats.map((seat) => seat.name)}>
              {deal.game === "holdem" && (
                <PhotoButton onPhoto={readTable} className={SMALL}>
                  Use a photo
                </PhotoButton>
              )}
            </DealPicker>
          ) : (
            <form onSubmit={submit} className="flex flex-col gap-6">
              {doubts && <PhotoDoubts reasons={doubts} onPhoto={readTable} />}
              {showdown.error && <ErrorNote>{showdown.error.message}</ErrorNote>}

              <section>
                <h2 className="font-semibold">Who won?</h2>
                <p aria-live="polite" className="mt-0.5 mb-3 text-[15px] text-muted">
                  {showdown.busy
                    ? "Comparing the cards…"
                    : before && result && before !== result
                      ? `Now it's ${result}, not ${before}.`
                      : !result
                        ? "Tap whoever took the pot, or two people who split it."
                        : byHand
                          ? "Tap two people if they split the pot."
                          : "The cards say so. Tap if it went differently."}
                </p>
                <div className="flex flex-wrap gap-2">
                  {seats.map((seat, i) => (
                    <button
                      key={i}
                      type="button"
                      aria-pressed={won[i]}
                      disabled={showdown.busy}
                      onClick={() => {
                        setChosen({ cards, won: won.map((w, at) => (at === i ? !w : w)) });
                        setBefore(undefined);
                      }}
                      className={`flex min-h-12 items-center gap-2.5 rounded-full py-1 pr-5 pl-1.5 font-medium transition ${
                        won[i] ? "foil" : "bg-raised hover:bg-lifted"
                      }`}
                    >
                      <SeatChip id={seat.user_id} name={seat.name} size={38} />
                      <bdi className="max-w-44 truncate">{seat.name}</bdi>
                    </button>
                  ))}
                </div>
              </section>

              <Field label="How big was the pot?">
                <MoneyInput
                  currency={currency}
                  value={pot}
                  onChange={(e) => setPot(e.target.value)}
                  placeholder="0"
                />
              </Field>
              {groupId === null && (
                <Field label="Where was it?">
                  <input
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder="Casino, or a friend's place"
                    maxLength={120}
                    dir="auto"
                    className={INPUT}
                  />
                </Field>
              )}

              <fieldset>
                <legend className="mb-2 text-sm font-medium text-muted">What was it like?</legend>
                <div className="flex flex-wrap gap-2">
                  {Object.entries(TAGS).map(([tag, label]) => {
                    const on = tags.includes(tag);
                    return (
                      <button
                        key={tag}
                        type="button"
                        aria-pressed={on}
                        onClick={() => setTags(on ? tags.filter((t) => t !== tag) : [...tags, tag])}
                        className={`${SMALL} ${on ? "ring-2 ring-ivory ring-inset" : ""}`}
                      >
                        {on && <Icon name="check" size={16} />}
                        {label}
                      </button>
                    );
                  })}
                </div>
              </fieldset>

              <Field label="How did it go?">
                <textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  rows={3}
                  maxLength={2000}
                  dir="auto"
                  className={INPUT}
                />
              </Field>
              {groupId !== null && (
                <Toggle checked={keep} onChange={setKeep}>
                  Keep it in my hands too
                </Toggle>
              )}

              {(invalid || saving.error) && <ErrorNote>{invalid || saving.error}</ErrorNote>}
              <button
                type="submit"
                disabled={saving.busy || showdown.busy || deal.table.board.length < 3}
                className={PRIMARY}
              >
                {saving.busy ? "Saving…" : "Save this hand"}
              </button>
              {deal.table.board.length < 3 && (
                <p className="-mt-3 text-center text-sm text-muted">
                  It needs a flop first: at least three cards on the board.
                </p>
              )}
            </form>
          )}
        </>
      )}

      {naming !== null && (
        <WhoSheet
          people={people.filter((p) => !seated.has(p.user_id))}
          name={seats[naming].name === seatName(naming) ? "" : seats[naming].name}
          onPick={(who) => {
            setSeats(seats.map((seat, i) => (i === naming ? who : seat)));
            setBefore(undefined);
            setNaming(null);
          }}
          onRemove={seats.length > 1 ? () => takeOut(naming) : undefined}
          onClose={() => setNaming(null)}
        />
      )}
    </ClothScreen>
  );
}
