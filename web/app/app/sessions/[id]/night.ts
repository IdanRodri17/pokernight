import type { Member, Person } from "@/lib/people";

export type Player = Person & {
  is_guest: boolean;
  is_me: boolean;
  buy_ins: { id: string; amount: number }[];
  buy_in_total: number;
  cash_out: number | null;
  net: number | null;
  confirmed: boolean;
};

/** One evening at a table. The API calls it a session. */
export type Night = {
  id: string;
  group_id: string;
  group_name: string;
  currency: string;
  title: string | null;
  played_on: string;
  started_at: string;
  status: string;
  type: "cash" | "tournament";
  is_host: boolean;
  can_rename: boolean;
  players: Player[];
  members: Member[];
  total_buy_ins: number;
  total_cash_outs: number;
  balance: number;
};

/** While a night is open several phones edit it, so keep checking for changes. */
export const LIVE_REFRESH_MS = 10_000;

/** Sends a change to the night and shows what came of it: the API answers with the
 *  whole new night. */
export type Write = (
  method: "POST" | "PUT" | "PATCH" | "DELETE",
  path: string,
  body?: unknown,
) => Promise<Night>;

const USUAL: Record<string, number[]> = { ILS: [50_00, 100_00, 200_00] };
const USUAL_ELSEWHERE = [20_00, 50_00, 100_00];

/** Three buy-ins to choose from: what this table plays tonight, filled up with common
 *  amounts. `usual` is the one most people took. */
export function quickAmounts({ currency, players }: Pick<Night, "currency" | "players">): {
  amounts: number[];
  usual: number;
} {
  const times = new Map<number, number>();
  for (const { amount } of players.flatMap((p) => p.buy_ins)) {
    times.set(amount, (times.get(amount) ?? 0) + 1);
  }
  const used = [...times].sort(([a, m], [b, n]) => n - m || a - b).map(([amount]) => amount);
  const amounts = [...new Set([...used, ...(USUAL[currency] ?? USUAL_ELSEWHERE)])]
    .slice(0, 3)
    .sort((a, b) => a - b);
  return { amounts, usual: used[0] ?? amounts[1] };
}

/** People in the order they joined the table, so everybody keeps their seat. */
export function inSeatOrder<P extends Person>(people: P[], members: Member[]): P[] {
  const seats = new Map(members.map((m, i) => [m.user_id, i]));
  const seat = (p: Person) => seats.get(p.user_id) ?? members.length; // left the table since
  return [...people].sort((a, b) => seat(a) - seat(b));
}
