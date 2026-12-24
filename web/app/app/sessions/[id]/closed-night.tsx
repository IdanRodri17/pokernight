import Link from "next/link";

import { SECONDARY } from "@/lib/button";
import { dayName, shortDay } from "@/lib/day";
import { netLabel } from "@/lib/money";
import { Screen } from "@/lib/screen";
import { Empty } from "@/lib/states";
import { WinnerCard } from "@/lib/winner-card";

import { Expenses } from "./expenses";
import type { Night } from "./night";
import { Payments } from "./payments";
import { PlayerLine } from "./player-line";

/** How the night ended: who took it, everybody's result, and who pays whom. */
export function ClosedNight({ night, action }: { night: Night; action: React.ReactNode }) {
  const ranked = [...night.players].sort((a, b) => (b.net ?? -Infinity) - (a.net ?? -Infinity));
  const best = ranked[0]?.net ?? 0;
  const winners = best > 0 ? ranked.filter((p) => p.net === best) : [];
  const others = ranked.slice(winners.length);
  const missing = ranked.some((p) => p.net === null);

  return (
    <Screen
      wide
      title={night.title || dayName(night.played_on)}
      subtitle={[
        night.group_name,
        night.type === "tournament" && "tournament",
        night.title && shortDay(night.played_on),
      ]
        .filter(Boolean)
        .join(", ")}
      back={{ href: `/app/groups/${night.group_id}?tab=nights`, label: "Back to the table" }}
      action={action}
    >
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 lg:items-start lg:gap-10">
        <section>
          {ranked.length === 0 ? (
            <Empty title="Nobody played">This night was closed before anyone bought in.</Empty>
          ) : winners.length === 0 ? (
            <Empty title="Nobody won">Everyone goes home with what they brought.</Empty>
          ) : (
            <div className="flex flex-col gap-3">
              {winners.map((w) => (
                <WinnerCard
                  key={w.user_id}
                  id={w.user_id}
                  name={w.display_name}
                  line={
                    <>
                      <bdi>{w.is_me ? "You" : w.display_name}</bdi>{" "}
                      {winners.length > 1
                        ? w.is_me
                          ? "share the night"
                          : "shares the night"
                        : night.type === "tournament"
                          ? w.is_me
                            ? "win the tournament"
                            : "wins the tournament"
                          : w.is_me
                            ? "take the night"
                            : "takes the night"}
                    </>
                  }
                  result={netLabel(best, night.currency)}
                />
              ))}
            </div>
          )}
          <ul className="mt-3">
            {others.map((p) => (
              <li key={p.user_id}>
                <Link
                  href={`/app/groups/${night.group_id}/members/${p.user_id}`}
                  className="flex items-center gap-3 rounded-2xl px-2 py-2.5 transition hover:bg-panel"
                >
                  <PlayerLine
                    player={p}
                    currency={night.currency}
                    note={p.net === null ? "never cashed out" : undefined}
                  />
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <div className="flex flex-col gap-3">
          <Payments night={night} incomplete={missing} />
          <div className="my-3 px-2">
            <Expenses night={night} />
          </div>
          <Link href={`/app/sessions/${night.id}/log-hand`} className={SECONDARY}>
            Log a hand from this night
          </Link>
        </div>
      </div>
    </Screen>
  );
}
