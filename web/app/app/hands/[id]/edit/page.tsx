import { HandLogger } from "@/lib/hand-logger";

export default async function EditHandPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <HandLogger target={{ kind: "edit", handId: id }} />;
}
