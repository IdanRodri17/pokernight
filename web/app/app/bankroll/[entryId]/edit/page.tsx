import { EntryForm } from "../../entry-form";

export default async function EditEntryPage({
  params,
}: {
  params: Promise<{ entryId: string }>;
}) {
  const { entryId } = await params;
  return <EntryForm entryId={entryId} />;
}
