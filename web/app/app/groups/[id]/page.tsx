import type { Metadata } from "next";

import { GroupDashboard } from "./dashboard";

export const metadata: Metadata = { title: "Table" };

export default async function GroupPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <GroupDashboard groupId={id} />;
}
