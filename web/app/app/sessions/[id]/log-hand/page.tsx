import { HandLogger } from "@/lib/hand-logger";

export default async function LogHandPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <HandLogger target={{ kind: "session", sessionId: id }} />;
}
