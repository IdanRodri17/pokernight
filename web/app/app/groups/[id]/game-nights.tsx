"use client";

import { useState } from "react";

import { SECONDARY } from "@/lib/button";
import type { GameNight } from "@/lib/game-nights";
import { Icon } from "@/lib/icons";

import { GameCard } from "./game-card";
import { PlanSheet } from "./plan-sheet";

/** The games to come: when, where, and who is in. */
export function GameNights({
  groupId,
  games,
  isHost,
  refresh,
}: {
  groupId: string;
  games: GameNight[];
  isHost: boolean;
  refresh: () => Promise<unknown>;
}) {
  const [planning, setPlanning] = useState(false);
  return (
    <section className="flex flex-col gap-3">
      {games.map((game) => (
        <GameCard
          key={game.id}
          game={game}
          isHost={isHost}
          refresh={refresh}
          onPlan={() => setPlanning(true)}
        />
      ))}
      {games.length === 0 && (
        <button type="button" onClick={() => setPlanning(true)} className={SECONDARY}>
          <Icon name="calendar" size={20} /> Plan the next game
        </button>
      )}
      {planning && (
        <PlanSheet groupId={groupId} refresh={refresh} onClose={() => setPlanning(false)} />
      )}
    </section>
  );
}
