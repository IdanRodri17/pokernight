export type Person = { user_id: string; display_name: string };

export type Member = Person & { role: string; is_guest: boolean };

/** Everyone in the same circle, seen from my place, as at a real table. */
export function fromMySeat<P extends Person>(people: P[], myId: string | null): P[] {
  const mine = Math.max(
    0,
    people.findIndex((p) => p.user_id === myId),
  );
  return [...people.slice(mine), ...people.slice(0, mine)];
}
