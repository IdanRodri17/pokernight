import type { Metadata } from "next";

import { TournamentScreen } from "./tournament-screen";

export const metadata: Metadata = { title: "Tournament" };

export default async function TournamentPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <TournamentScreen nightId={id} />;
}
