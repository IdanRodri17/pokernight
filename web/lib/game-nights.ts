export type Answer = "going" | "maybe" | "out";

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
