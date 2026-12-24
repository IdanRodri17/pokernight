import type { Person } from "@/lib/people";

const person = (user_id: string, display_name: string): Person => ({ user_id, display_name });

// The colors of chips and cloths come from the ids, as in the app.
export const IDAN = person("idan-1", "Idan");
export const DANA = person("dana-6", "Dana");
export const OMER = person("omer-6", "Omer");
export const NOA = person("noa-1", "Noa");
export const MOSHE = person("moshe-5", "Moshe");
export const DANIEL = person("daniel-3", "דניאל");

/** In the order they sit, with whoever holds the phone at the bottom. */
export const PLAYERS = [IDAN, DANA, OMER, NOA, MOSHE, DANIEL];

export const THURSDAY = { id: "thursday-4", name: "Thursday Night" }; // pine
export const FAMILY = { id: "family-1", name: "Family" }; // wine
export const OFFICE = { id: "thursday-6", name: "Office game" }; // royal
