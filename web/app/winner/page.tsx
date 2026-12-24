import type { Metadata } from "next";

import { WhoWon } from "./who-won";

export const metadata: Metadata = {
  title: "Who won?",
  description: "Put the cards on the table and see who wins. No account needed.",
};

export default function WinnerPage() {
  return <WhoWon />;
}
