import Link from "next/link";

import { shortDay } from "@/lib/day";
import { Icon } from "@/lib/icons";
import { formatMinor } from "@/lib/money";
import { Empty, ErrorNote, Loading } from "@/lib/states";
import { useApi } from "@/lib/use-api";

type FeedEvent = {
  id: string;
  type: string;
  payload: {
    hand_id?: string;
    winner_name?: string | null;
    winning_hand?: string | null;
    pot?: number | null;
  };
  created_at: string;
};

export function FeedSection({ groupId, currency }: { groupId: string; currency: string }) {
  const { data: events, error } = useApi<FeedEvent[]>(`/groups/${groupId}/feed`);

  if (error) return <ErrorNote>{error.message}</ErrorNote>;
  if (!events) return <Loading />;
  if (events.length === 0) {
    return <Empty title="Nothing happened yet">Logged hands show up here, newest first.</Empty>;
  }
  return (
    <ul className="-mx-2">
      {events.map(({ id, payload: hand, created_at }) => (
        <li key={id}>
          <Link
            href={`/app/hands/${hand.hand_id}`}
            className="flex items-center gap-3 rounded-2xl px-2 py-3 transition hover:bg-panel"
          >
            <span className="grid size-10 place-items-center rounded-full bg-panel text-muted">
              <Icon name="hands" size={21} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate font-medium">
                {hand.winner_name ? (
                  <>
                    <bdi>{hand.winner_name}</bdi> won a hand
                  </>
                ) : (
                  "A hand was logged"
                )}
              </span>
              <span className="block truncate text-sm text-muted">
                {[
                  hand.winning_hand,
                  hand.pot != null && `${formatMinor(hand.pot, currency)} pot`,
                  shortDay(created_at),
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
