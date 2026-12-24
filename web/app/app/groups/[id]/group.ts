import type { Member } from "@/lib/people";
import { useApi } from "@/lib/use-api";

export type Group = {
  id: string;
  name: string;
  invite_code: string;
  currency: string;
  members: Member[];
};

export const useGroup = (id: string) => useApi<Group>(`/groups/${id}`);
