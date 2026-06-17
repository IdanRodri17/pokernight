import { HandLogger } from "../hand-logger";

export default async function LogHandPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <HandLogger sessionId={id} />;
}
