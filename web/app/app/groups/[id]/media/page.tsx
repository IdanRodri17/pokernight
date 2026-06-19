import { MediaGallery } from "./media-gallery";

export default async function GroupMediaPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <MediaGallery groupId={id} />;
}
