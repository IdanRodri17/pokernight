import type { Metadata } from "next";

import { EditHand } from "./edit-hand";

export const metadata: Metadata = { title: "Change a hand" };

export default async function EditHandPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <EditHand handId={id} />;
}
