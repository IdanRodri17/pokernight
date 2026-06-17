import { HandView } from "./hand-view";

export default async function HandPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <HandView handId={id} />;
}
