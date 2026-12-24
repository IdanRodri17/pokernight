import { Chip } from "@/lib/chip";
import type { Person } from "@/lib/people";

/** People to choose from. */
export function PeopleList({
  people,
  onPick,
}: {
  people: Person[];
  onPick: (person: Person) => void;
}) {
  return (
    <ul className="-mx-2">
      {people.map((person) => (
        <li key={person.user_id}>
          <button
            type="button"
            onClick={() => onPick(person)}
            className="flex w-full items-center gap-3 rounded-2xl px-2 py-2 text-left font-medium transition hover:bg-raised"
          >
            <Chip id={person.user_id} name={person.display_name} />
            <bdi className="truncate">{person.display_name}</bdi>
          </button>
        </li>
      ))}
    </ul>
  );
}
