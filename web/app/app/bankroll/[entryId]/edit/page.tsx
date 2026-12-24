import type { Metadata } from "next";

import { EntryForm } from "../../entry-form";

export const metadata: Metadata = { title: "Change a game" };

export default async function EditEntryPage({
  params,
}: {
  params: Promise<{ entryId: string }>;
}) {
  const { entryId } = await params;
  return <EntryForm entryId={entryId} />;
}
