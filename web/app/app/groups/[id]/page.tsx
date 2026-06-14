import { GroupDashboard } from "./dashboard";

export default async function GroupPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <GroupDashboard groupId={id} />;
}
