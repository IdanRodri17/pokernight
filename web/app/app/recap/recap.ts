import type { Month } from "./month-bars";

export type Recap = {
  year: number;
  years: number[];
  currency: string;
  currencies: string[];
  games: number;
  wins: number;
  net: number;
  best_run: number;
  best_night: { date: string; name: string; net: number } | null;
  usual_table: { group_id: string | null; name: string } | null;
  most_nights_with: { user_id: string; name: string; nights: number } | null;
  hands_logged: number;
  months: Month[];
};
