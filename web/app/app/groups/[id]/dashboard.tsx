"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";

import { ICON, PRIMARY } from "@/lib/button";
import { Chip, ChipColors, EmptySeat } from "@/lib/chip";
import { today } from "@/lib/dates";
import { Icon } from "@/lib/icons";
import { clothFor } from "@/lib/palette";
import { fromMySeat } from "@/lib/people";
import { CrowdChip, PokerTable, SEAT_CHIP, type TableSeat } from "@/lib/poker-table";
import { ClothScreen } from "@/lib/screen";
import { MAX_SEATS, fitIn } from "@/lib/seats";
import { Segments } from "@/lib/segments";
import { ErrorNote, ScreenState } from "@/lib/states";
import { useAction, useApi, useApiSend } from "@/lib/use-api";
import { useUserId } from "@/lib/use-user-id";

import { FeedSection } from "./feed-section";
import { type Group, useGroup } from "./group";
import { HandsSection } from "./hands-section";
import { InviteSheet } from "./invite-sheet";
import { Leaderboard } from "./leaderboard";
import { type NightSummary, SessionsSection } from "./sessions-section";

const TABS = [
  { key: "standings", label: "Standings" },
  { key: "nights", label: "Nights" },
  { key: "hands", label: "Hands" },
  { key: "activity", label: "Activity" },
] as const;

type Tab = (typeof TABS)[number]["key"];

export function GroupDashboard({ groupId }: { groupId: string }) {
  const { data: group, error, mutate } = useGroup(groupId);
  const nights = useApi<NightSummary[]>(`/groups/${groupId}/sessions`);
  const send = useApiSend();
  const router = useRouter();
  const { run, busy, error: startError } = useAction();
  const [inviting, setInviting] = useState(false);

  // In the address, so that coming back from a hand shows the hands again.
  const asked = useSearchParams().get("tab");
  const tab = TABS.find((t) => t.key === asked)?.key ?? "standings";
  const show = (next: Tab) => window.history.replaceState(null, "", `?tab=${next}`);

  if (!group) {
    return (
      <ScreenState
        error={error}
        missing="This table doesn't exist, or you're not one of its players."
        back={{ href: "/app", label: "Your tables" }}
        onRetry={() => mutate()}
      />
    );
  }

  function startNight() {
    run(async () => {
      const night = await send<{ id: string }>("POST", `/groups/${groupId}/sessions`, {
        played_on: today(),
      });
      router.push(`/app/sessions/${night.id}`);
    });
  }

  const running = nights.data?.find((n) => n.status === "open");

  return (
    <ChipColors ids={group.members.map((m) => m.user_id)}>
      <ClothScreen
        cloth={clothFor(group.id)}
        title={group.name}
        back={{ href: "/app", label: "Your tables" }}
        action={
          <Link href={`/app/groups/${groupId}/settings`} aria-label="Table settings" className={ICON}>
            <Icon name="settings" />
          </Link>
        }
        top={
          <Table group={group} onInvite={() => setInviting(true)}>
            {running ? (
              <>
                <span className="mb-2 flex items-center gap-2 text-sm font-medium">
                  <span className="size-2 rounded-full bg-up" /> Playing now
                </span>
                <Link href={`/app/sessions/${running.id}`} className={`${PRIMARY} w-full px-2!`}>
                  Open the night
                </Link>
              </>
            ) : (
              nights.data && (
                <button
                  type="button"
                  onClick={startNight}
                  disabled={busy}
                  className={`${PRIMARY} w-full px-2!`}
                >
                  Start a night
                </button>
              )
            )}
          </Table>
        }
      >
        {startError && <ErrorNote>{startError}</ErrorNote>}
        <Segments label="Show" options={[...TABS]} value={tab} onChange={show} />
        {tab === "standings" && <Leaderboard groupId={groupId} currency={group.currency} />}
        {tab === "nights" && <SessionsSection nights={nights} currency={group.currency} />}
        {tab === "hands" && <HandsSection groupId={groupId} />}
        {tab === "activity" && <FeedSection groupId={groupId} currency={group.currency} />}
      </ClothScreen>
      {inviting && (
        <InviteSheet group={group} refresh={() => mutate()} onClose={() => setInviting(false)} />
      )}
    </ChipColors>
  );
}

function Table({
  group,
  onInvite,
  children,
}: {
  group: Group;
  onInvite: () => void;
  children: React.ReactNode;
}) {
  const myId = useUserId();
  const people = fromMySeat(group.members, myId);
  const { seated, standing } = fitIn(people, MAX_SEATS - 1); // one stays free for a friend

  const seats: TableSeat[] = seated.map((m) => ({
    key: m.user_id,
    chip: <Chip id={m.user_id} name={m.display_name} size={SEAT_CHIP} />,
    label: (
      <bdi className="max-w-full truncate">{m.user_id === myId ? "You" : m.display_name}</bdi>
    ),
    action: "results",
    href: `/app/groups/${group.id}/members/${m.user_id}`,
  }));
  if (standing > 0) {
    seats.push({
      key: "more",
      chip: <CrowdChip count={standing} />,
      label: "More",
      action: "players",
      href: `/app/groups/${group.id}/settings`,
    });
  }
  seats.push({
    key: "invite",
    chip: <EmptySeat size={SEAT_CHIP} />,
    label: "Invite",
    action: "a friend",
    onClick: onInvite,
  });

  return (
    <PokerTable felt={clothFor(group.id).felt} seats={seats}>
      {children}
    </PokerTable>
  );
}
