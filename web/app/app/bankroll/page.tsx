import type { Metadata } from "next";

import { Bankroll } from "./bankroll-dashboard";

export const metadata: Metadata = { title: "Money" };

export default function BankrollPage() {
  return <Bankroll />;
}
