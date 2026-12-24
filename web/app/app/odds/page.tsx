import type { Metadata } from "next";

import { OddsCalculator } from "./odds-calculator";

export const metadata: Metadata = { title: "Odds" };

export default function OddsPage() {
  return <OddsCalculator />;
}
