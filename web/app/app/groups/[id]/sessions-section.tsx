import Link from "next/link";
import type { SWRResponse } from "swr";

import { shortDay } from "@/lib/day";
import { formatMinor, netClass, netLabel } from "@/lib/money";
import { Name } from "@/lib/name";
import { Empty, ErrorNote, Loading } from "@/lib/states";
import type { ApiError } from "@/lib/use-api";

export type NightSummary = {
  id: string;
  title: string | null;
  played_on: string;
  status: string;
  type: "cash" | "tournament";
  player_count: number;
  total_buy_ins: number;
  winner_name: string | null;
  winner_net: number | null;
  my_net: number | null;
};

export function SessionsSection({
  nights: { data: nights, error },
  currency,
}: {
  nights: SWRResponse<NightSummary[], ApiError>;
  currency: string;
}) {
  if (error) return <ErrorNote>{error.message}</ErrorNote>;
  if (!nights) return <Loading />;
  if (nights.length === 0) {
    return (
      <Empty title="No nights yet">
        Start one when you sit down to play. Everybody adds their own buy-ins from their phone.
      </Empty>
    );
  }
  return (
    <ul className="-mx-2 flex flex-col">
      {nights.map((n) => (
        <li key={n.id}>
          <Link
            href={`/app/sessions/${n.id}`}
            className="flex items-center gap-4 rounded-2xl px-2 py-3 transition hover:bg-panel"
          >
            <span className="min-w-0 flex-1">
              <Name className="font-medium">{n.title || shortDay(n.played_on)}</Name>
              <span className="block truncate text-sm text-muted">
                {n.title && `${shortDay(n.played_on)} · `}
                {n.type === "tournament" && "Tournament · "}
                {n.status !== "open" && n.winner_name ? (
                  <>
                    <bdi>{n.winner_name}</bdi> won {formatMinor(n.winner_net ?? 0, currency)}
                  </>
                ) : (
                  `${n.player_count} ${n.player_count === 1 ? "player" : "players"}, ${formatMinor(n.total_buy_ins, currency)} in`
                )}
              </span>
            </span>
            {n.status === "open" ? (
              <span className="flex items-center gap-2 text-sm font-medium">
                <span className="size-2 rounded-full bg-up" /> Playing
              </span>
            ) : (
              n.my_net !== null && (
                <span className={`font-semibold tabular-nums ${netClass(n.my_net)}`}>
                  <span className="sr-only">You: </span>
                  {netLabel(n.my_net, currency)}
                </span>
              )
            )}
          </Link>
        </li>
      ))}
    </ul>
  );
}
