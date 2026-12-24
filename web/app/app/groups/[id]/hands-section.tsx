import { HandGallery, type HandSummary } from "@/lib/hand-gallery";
import { Empty, ErrorNote, Loading } from "@/lib/states";
import { useApi } from "@/lib/use-api";

export function HandsSection({ groupId }: { groupId: string }) {
  const { data: hands, error } = useApi<HandSummary[]>(`/groups/${groupId}/hands`);

  if (error) return <ErrorNote>{error.message}</ErrorNote>;
  if (!hands) return <Loading />;
  if (hands.length === 0) {
    return (
      <Empty title="No hands yet">
        Somebody hits quads? Tap &ldquo;Log a hand&rdquo; during the night, and it stays here.
      </Empty>
    );
  }
  return <HandGallery hands={hands} />;
}
