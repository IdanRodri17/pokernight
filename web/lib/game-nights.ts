export type Answer = "going" | "maybe" | "out";

export const ANSWERS: { value: Answer; mine: string; label: string }[] = [
  { value: "going", mine: "I'm in", label: "In" },
  { value: "maybe", mine: "Maybe", label: "Maybe" },
  { value: "out", mine: "Can't", label: "Can't" },
];

export type NightPlayer = {
  user_id: string;
  display_name: string;
  is_guest: boolean;
  answer: Answer | null;
};

export type GameNight = {
  id: string;
  group_id: string;
  group_name: string;
  starts_at: string;
  location: string | null;
  notes: string | null;
  can_edit: boolean;
  players: NightPlayer[];
};
