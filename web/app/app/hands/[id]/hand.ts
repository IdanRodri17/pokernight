import type { HandDraft } from "@/lib/hand-form";
import { useApi } from "@/lib/use-api";

import type { Group } from "../../groups/[id]/group";

export type Hand = HandDraft & {
  id: string;
  group_id: string | null; // null for a hand of my own
  session_id: string | null;
  currency: string;
  logged_by: string;
  created_at: string;
};

/** A hand and the table it was played at, whose players bring their colors. Somebody
 *  who left the table keeps the hands they saved, without it. */
export function useHand(id: string) {
  const { data: hand, error, mutate } = useApi<Hand>(`/hands/${id}`);
  const table = useApi<Group>(hand?.group_id ? `/groups/${hand.group_id}` : null);
  const waiting = hand?.group_id && !table.data && !table.error;
  return { hand: waiting ? undefined : hand, table: table.data, error, mutate };
}
