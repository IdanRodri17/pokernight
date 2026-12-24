import type { Metadata } from "next";

import { LogHand } from "./log-hand";

export const metadata: Metadata = { title: "Log a hand" };

export default async function LogHandPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <LogHand nightId={id} />;
}
