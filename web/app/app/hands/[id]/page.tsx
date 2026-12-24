import type { Metadata } from "next";

import { HandView } from "./hand-view";

export const metadata: Metadata = { title: "Hand" };

export default async function HandPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <HandView handId={id} />;
}
