"use client";

import { PRIMARY, SECONDARY } from "@/lib/button";
import { Chip } from "@/lib/chip";
import { Icon } from "@/lib/icons";
import { formatMinor } from "@/lib/money";
import type { Person } from "@/lib/people";
import { Sheet } from "@/lib/sheet";
import { ErrorNote } from "@/lib/states";
import { useAction } from "@/lib/use-api";

import { BuyInForm } from "./buy-in-form";
import { CashOutForm } from "./cash-out-form";
import type { Night, Write } from "./night";

/** Everything one player put in and took out tonight, to add to or to correct. For the
 *  host that is anyone at the table, for everybody else only themselves. */
export function PlayerSheet({
  night,
  person,
  isMe,
  write,
  onClose,
}: {
  night: Night;
  person: Person;
  isMe: boolean;
  write: Write;
  onClose: () => void;
}) {
  const { run, busy, error } = useAction();
  const player = night.players.find((p) => p.user_id === person.user_id);

  return (
    <Sheet
      title={
        <span className="flex items-center gap-3">
          <Chip id={person.user_id} name={person.display_name} size={38} />
          <bdi className="truncate">{isMe ? "Your numbers" : person.display_name}</bdi>
        </span>
      }
      onClose={onClose}
    >
      <section>
        <h3 className="mb-3 font-medium">
          {player && player.buy_ins.length > 0
            ? `In for ${formatMinor(player.buy_in_total, night.currency)}`
            : "Not in yet"}
        </h3>
        {player && player.buy_ins.length > 0 && (
          <ul className="mb-3 flex flex-wrap gap-2">
            {player.buy_ins.map((b) => (
              <li
                key={b.id}
                className="flex items-center rounded-full bg-black/25 pl-4 text-[15px] font-medium"
              >
                {formatMinor(b.amount, night.currency)}
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => run(() => write("DELETE", `/buyins/${b.id}`))}
                  aria-label={`Remove the buy-in of ${formatMinor(b.amount, night.currency)}`}
                  className="grid size-10 place-items-center rounded-full text-faint transition hover:text-down disabled:opacity-50"
                >
                  <Icon name="close" size={17} />
                </button>
              </li>
            ))}
          </ul>
        )}
        {error && (
          <div className="mb-3">
            <ErrorNote>{error}</ErrorNote>
          </div>
        )}
        <BuyInForm
          night={night}
          write={write}
          userId={isMe ? undefined : person.user_id}
          verb={player ? "Add" : "Buy in"}
          look={player ? SECONDARY : PRIMARY}
        />
      </section>
      {player && (
        <section className="mt-6 border-t border-white/10 pt-5">
          <CashOutForm night={night} player={player} write={write} onSaved={onClose} />
        </section>
      )}
    </Sheet>
  );
}
