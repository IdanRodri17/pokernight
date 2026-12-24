import type { Metadata } from "next";

import { GroupSettings } from "./group-settings";

export const metadata: Metadata = { title: "Table settings" };

export default async function GroupSettingsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <GroupSettings groupId={id} />;
}
