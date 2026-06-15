import { MemberStats } from "./member-stats";

export default async function MemberPage({
  params,
}: {
  params: Promise<{ id: string; uid: string }>;
}) {
  const { id, uid } = await params;
  return <MemberStats groupId={id} memberId={uid} />;
}
