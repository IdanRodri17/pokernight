import { redirect } from "next/navigation";

/** The gallery is a part of the table's page now; old links still work. */
export default async function GroupMediaPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  redirect(`/app/groups/${id}?tab=hands`);
}
