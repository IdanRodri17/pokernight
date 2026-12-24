import type { Clock } from "@/lib/clock";
import type { Person } from "@/lib/people";
import { useStored } from "@/lib/use-stored";

/** A tournament lives on the phone that runs its clock, so that it doesn't stop when the
 *  connection does. Only the prizes go to the server. */
export type Tournament = {
  clock: Clock;
  /** Who has no chips left, the first one first. */
  out: string[];
  silent: boolean;
  /** To draw the clock without asking the server. */
  table: { id: string; name: string };
};

export const useTournament = (nightId: string) =>
  useStored<Tournament>(`pn-tournament-${nightId}`);

/** Players in the order they finished. As long as several are left, the first places are
 *  open: null. */
export function finishers<P extends Person>(players: P[], out: string[]): (P | null)[] {
  const byId = new Map(players.map((p) => [p.user_id, p]));
  const gone = out.flatMap((id) => byId.get(id) ?? []).reverse();
  const left = players.filter((p) => !out.includes(p.user_id));
  return [...(left.length === 1 ? left : left.map(() => null)), ...gone];
}
