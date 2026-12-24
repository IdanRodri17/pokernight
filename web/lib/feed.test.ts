import { expect, it } from "vitest";

import {
  type HandLogged,
  type SessionResult,
  eventDay,
  handWinners,
  withMyReaction,
} from "./feed";

const EVENT: HandLogged = {
  id: "e1",
  type: "hand_logged",
  created_at: "2026-12-24T20:00:00Z",
  payload: { hand_id: "h1", winners: [], winning_hand: "Flush", pot: 1000 },
  reactions: [{ emoji: "😂", count: 2, mine: null }],
  comments: 0,
};

it("adds my reaction in the fixed order, then takes it back", () => {
  const on = withMyReaction(EVENT, "🔥", true);
  expect(on.reactions).toEqual([
    { emoji: "🔥", count: 1, mine: "sending" },
    { emoji: "😂", count: 2, mine: null },
  ]);
  expect(withMyReaction(on, "🔥", false).reactions).toEqual(EVENT.reactions);
});

it("joins a reaction that others already gave", () => {
  const [laugh] = withMyReaction(EVENT, "😂", true).reactions;
  expect(laugh).toEqual({ emoji: "😂", count: 3, mine: "sending" });
});

it("knows the winner of hands from the first version of the app", () => {
  const old = (winner_name: string | null): HandLogged => ({
    ...EVENT,
    payload: { hand_id: "h1", winner_name, winning_hand: null, pot: null },
  });
  expect(handWinners(old("Idan"))).toEqual([{ user_id: null, display_name: "Idan" }]);
  expect(handWinners(old(null))).toEqual([]);
});

it("says when it happened", () => {
  const now = new Date(2026, 11, 24, 21); // here, not in London
  const played = (played_on: string): SessionResult => ({
    ...EVENT,
    type: "session_result",
    payload: { session_id: "s1", played_on, winners: [], won: 0, players: 2, buy_ins: 100 },
  });
  expect(eventDay(played("2026-12-24"), now)).toBe("Today");
  expect(eventDay(played("2026-12-23"), now)).toBe("Yesterday");
  expect(eventDay(played("2026-12-22"), now)).toBe("Tue, Dec 22");
  expect(eventDay({ ...EVENT, created_at: now.toISOString() }, now)).toBe("Today");
});
