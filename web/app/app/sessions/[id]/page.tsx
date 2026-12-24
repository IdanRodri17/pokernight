import type { Metadata } from "next";

import { SessionScreen } from "./session-screen";

export const metadata: Metadata = { title: "Night" };

export default async function SessionPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <SessionScreen sessionId={id} />;
}
