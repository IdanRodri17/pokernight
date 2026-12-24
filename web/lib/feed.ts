import { localDate } from "@/lib/dates";
import { shortDay } from "@/lib/day";

export type Reaction = { emoji: string; count: number; mine: string | null };

type Common = { id: string; created_at: string; reactions: Reaction[]; comments: number };
/** With the name of that evening. Without an id it was somebody from outside the table. */
export type Winner = { user_id: string | null; display_name: string };

export type HandLogged = Common & {
  type: "hand_logged";
  payload: {
    hand_id: string;
    winners?: Winner[];
    winner_name?: string | null; // instead of `winners`, in the first version of the app
    winning_hand: string | null;
    pot: number | null;
  };
};
export type SessionResult = Common & {
  type: "session_result";
  payload: {
    session_id: string;
    played_on: string;
    winners: Winner[]; // empty when everybody broke even
    won: number;
    players: number;
    buy_ins: number;
  };
};
export type FeedEvent = HandLogged | SessionResult;

/** Who won the hand: nobody if it wasn't said, several for a split pot. */
export function handWinners({ payload: { winners, winner_name } }: HandLogged): Winner[] {
  return winners ?? (winner_name ? [{ user_id: null, display_name: winner_name }] : []);
}

/** The day it happened: "Today", "Yesterday" or "Thu, Dec 24". */
export function eventDay(event: FeedEvent, now = new Date()): string {
  const day =
    event.type === "session_result"
      ? event.payload.played_on
      : localDate(new Date(event.created_at));
  const daysAgo = (Date.parse(localDate(now)) - Date.parse(day)) / 86_400_000;
  return ["Today", "Yesterday"][daysAgo] ?? shortDay(day, now);
}

/** The emoji to choose from, in the order they are shown. The API takes no others. */
export const EMOJI = ["🔥", "👏", "😂", "🤯", "😭", "💸"];

/** The event as it will look once I add (or take back) a reaction. */
export function withMyReaction<T extends FeedEvent>(event: T, emoji: string, on: boolean): T {
  const count = event.reactions.find((r) => r.emoji === emoji)?.count ?? 0;
  const changed = { emoji, count: count + (on ? 1 : -1), mine: on ? "sending" : null };
  const all = [...event.reactions.filter((r) => r.emoji !== emoji), changed]
    .filter((r) => r.count > 0)
    .sort((a, b) => EMOJI.indexOf(a.emoji) - EMOJI.indexOf(b.emoji));
  return { ...event, reactions: all };
}
