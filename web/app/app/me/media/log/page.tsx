import type { Metadata } from "next";

import { LogMyHand } from "./log-my-hand";

export const metadata: Metadata = { title: "Log a hand" };

export default function LogMyHandPage() {
  return <LogMyHand />;
}
