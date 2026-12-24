import type { Metadata } from "next";

import { MemberStats } from "./member-stats";

export const metadata: Metadata = { title: "Player" };

export default async function MemberPage({
  params,
}: {
  params: Promise<{ id: string; uid: string }>;
}) {
  const { id, uid } = await params;
  return <MemberStats groupId={id} memberId={uid} />;
}
