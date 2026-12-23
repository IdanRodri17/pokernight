export type Reaction = { emoji: string; count: number; mine: string | null };

type Common = { id: string; created_at: string; reactions: Reaction[]; comments: number };
export type HandLogged = Common & {
  type: "hand_logged";
  payload: {
    hand_id: string;
    winner_name: string | null;
    winning_hand: string | null;
    pot: number | null;
  };
};
export type SessionResult = Common & {
  type: "session_result";
  payload: {
    session_id: string;
    played_on: string;
    winners: string[]; // empty when everyone broke even
    won: number;
    players: number;
    buy_ins: number;
  };
};
export type FeedEvent = HandLogged | SessionResult;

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
