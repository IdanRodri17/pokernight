"use client";

import { ChipColors } from "@/lib/chip";
import { startClock } from "@/lib/clock";
import { Empty, ScreenState } from "@/lib/states";
import { Screen } from "@/lib/screen";
import { useApi } from "@/lib/use-api";

import type { Night } from "../night";
import { ClockScreen } from "./clock-screen";
import { Setup } from "./setup";
import { useTournament } from "./tournament";

/** Rebuys come in from other phones. */
const REFRESH_MS = 30_000;

export function TournamentScreen({ nightId }: { nightId: string }) {
  const { data: night, error, mutate } = useApi<Night>(`/sessions/${nightId}`, {
    refreshInterval: REFRESH_MS,
  });
  const [tournament, store] = useTournament(nightId);
  const back = { href: `/app/sessions/${nightId}`, label: "Back to the night" };

  // The clock goes on without the server, as long as it is still the same night.
  if (tournament && night?.status !== "closed") {
    return (
      <ChipColors ids={(night?.members ?? []).map((m) => m.user_id)}>
        <ClockScreen
          tournament={tournament}
          night={night}
          back={back}
          onChange={store}
          onStop={() => store(null)}
        />
      </ChipColors>
    );
  }
  if (!night || tournament === undefined) {
    return (
      <ScreenState
        error={error}
        missing="This night doesn't exist, or you're not one of the table's players."
        back={back}
        onRetry={() => mutate()}
      />
    );
  }
  if (night.status === "closed") {
    return (
      <Screen title="Tournament" back={back}>
        <Empty title="This night is over">Start a new one to play a tournament.</Empty>
      </Screen>
    );
  }
  return (
    <Setup
      night={night}
      back={back}
      onStart={(levels) =>
        store({
          clock: startClock(levels, Date.now()),
          out: [],
          silent: false,
          table: { id: night.group_id, name: night.group_name },
        })
      }
    />
  );
}
