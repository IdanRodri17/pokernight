import type { Metadata } from "next";

import { recapYear } from "@/lib/recap-year";

import { RecapScreen } from "./recap-screen";

export const metadata: Metadata = { title: "Year in review" };

export default async function RecapPage({
  searchParams,
}: {
  searchParams: Promise<{ year?: string }>;
}) {
  const { year } = await searchParams;
  return <RecapScreen year={/^20\d\d$/.test(year ?? "") ? Number(year) : recapYear()} />;
}
