"use client";

import Link from "next/link";

import { Icon } from "@/lib/icons";
import { isRecapSeason, recapYear } from "@/lib/recap-year";
import { useApi } from "@/lib/use-api";

import type { Recap } from "./recap";

/** The way to the year in review. */
export function RecapCard({ year, line }: { year: number; line: string }) {
  return (
    <Link
      href="/app/recap"
      className="flex items-center gap-3 rounded-3xl bg-panel py-3.5 pr-4 pl-5 transition hover:bg-raised"
    >
      <span className="min-w-0 flex-1">
        <span className="block font-semibold">Your {year} in poker</span>
        <span className="block text-[15px] text-muted">{line}</span>
      </span>
      <Icon name="next" size={20} className="text-muted" />
    </Link>
  );
}

/** On the home screen it is only there around New Year, for whoever has something to look
 *  back at. */
export function SeasonalRecapCard() {
  const year = recapYear();
  const { data: recap } = useApi<Recap>(isRecapSeason() ? `/me/recap?year=${year}` : null);
  if (!recap?.games) return null;
  return (
    <RecapCard
      year={year}
      line={`${recap.games === 1 ? "1 game" : `${recap.games} games`}, and what came of them`}
    />
  );
}
