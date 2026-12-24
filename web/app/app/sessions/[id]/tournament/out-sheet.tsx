import { Chip } from "@/lib/chip";
import { Name } from "@/lib/name";
import { ordinal } from "@/lib/prizes";
import { Sheet } from "@/lib/sheet";

import type { Player } from "../night";

/** Who has no chips left? The order they leave in decides the prizes. */
export function OutSheet({
  players,
  out,
  onChange,
  onClose,
}: {
  players: Player[];
  out: string[];
  onChange: (out: string[]) => void;
  onClose: () => void;
}) {
  // Somebody has to win.
  const lastOneIn = players.filter((p) => !out.includes(p.user_id)).length <= 1;
  return (
    <Sheet title="Who is out?" onClose={onClose}>
      <p className="mb-3 text-[15px] text-muted">
        Tap whoever lost their last chip. If they buy back in, tap them again.
      </p>
      <ul className="-mx-2">
        {players.map((p) => {
          const at = out.indexOf(p.user_id);
          const isOut = at >= 0;
          return (
            <li key={p.user_id}>
              <button
                type="button"
                aria-pressed={isOut}
                disabled={!isOut && lastOneIn}
                onClick={() =>
                  onChange(isOut ? out.filter((id) => id !== p.user_id) : [...out, p.user_id])
                }
                className="flex w-full items-center gap-3 rounded-2xl px-2 py-2.5 text-left transition hover:bg-raised"
              >
                <Chip
                  id={p.user_id}
                  name={p.display_name}
                  className={isOut ? "opacity-45" : ""}
                />
                <span className="min-w-0 flex-1">
                  <Name className="font-medium">{p.is_me ? "You" : p.display_name}</Name>
                </span>
                <span className={isOut ? "font-semibold" : "text-sm text-muted"}>
                  {isOut ? ordinal(players.length - at) : "Playing"}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </Sheet>
  );
}
