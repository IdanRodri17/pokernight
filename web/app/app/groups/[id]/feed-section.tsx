"use client";

import { SECONDARY } from "@/lib/button";
import type { FeedEvent } from "@/lib/feed";
import { Empty, ErrorNote, Loading } from "@/lib/states";
import { useApiPages } from "@/lib/use-api";

import { EventCard } from "./event-card";

const PAGE_SIZE = 15;
/** Others react and comment while you look. */
const LIVE_REFRESH_MS = 15_000;

/** What happened at this table, and what the others say about it. */
export function FeedSection({ groupId, currency }: { groupId: string; currency: string }) {
  const feed = useApiPages<FeedEvent>(`/groups/${groupId}/feed`, PAGE_SIZE, {
    refreshInterval: LIVE_REFRESH_MS,
  });

  /** Show the change straight away; put it back if the API says no. */
  function change(next: FeedEvent, request: () => Promise<FeedEvent>) {
    const put = (event: FeedEvent) => (pages: FeedEvent[][] = []) =>
      pages.map((page) => page.map((e) => (e.id === event.id ? event : e)));
    return feed.mutate(async (pages) => put(await request())(pages), {
      optimisticData: put(next),
      revalidate: false,
    });
  }

  if (feed.error) return <ErrorNote>{feed.error.message}</ErrorNote>;
  if (!feed.rows) return <Loading />;
  if (feed.rows.length === 0) {
    return (
      <Empty title="Nothing happened yet">
        Results and logged hands show up here, and everybody has something to say about them.
      </Empty>
    );
  }
  return (
    <>
      <ul className="flex flex-col gap-3">
        {feed.rows.map((event) => (
          <EventCard
            key={event.id}
            event={event}
            currency={currency}
            onReact={change}
            onComment={() => feed.mutate()}
          />
        ))}
      </ul>
      {feed.hasMore && (
        <button
          type="button"
          onClick={feed.loadMore}
          disabled={feed.loadingMore}
          className={SECONDARY}
        >
          Show older
        </button>
      )}
    </>
  );
}
