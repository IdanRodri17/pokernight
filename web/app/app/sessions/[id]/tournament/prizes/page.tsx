import type { Metadata } from "next";

import { PrizesScreen } from "./prizes-screen";

export const metadata: Metadata = { title: "Prizes" };

export default async function PrizesPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <PrizesScreen nightId={id} />;
}
