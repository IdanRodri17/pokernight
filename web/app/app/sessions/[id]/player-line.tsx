import { Chip } from "@/lib/chip";
import { formatMinor } from "@/lib/money";
import { Name } from "@/lib/name";
import { Net } from "@/lib/net";

import type { Player } from "./night";

/** One player's night in a row: what they put in, took out and won. */
export function PlayerLine({
  player,
  currency,
  note,
}: {
  player: Player;
  currency: string;
  note?: string;
}) {
  const { buy_ins: buyIns, cash_out: cashOut, net } = player;
  const times = buyIns.length > 1 && ` in ${buyIns.length} buy-ins`;
  return (
    <>
      <Chip id={player.user_id} name={player.display_name} />
      <span className="min-w-0 flex-1">
        <Name className="font-medium">{player.is_me ? "You" : player.display_name}</Name>
        <span className="block text-sm text-muted">
          In {formatMinor(player.buy_in_total, currency)}
          {cashOut === null ? times : `, out ${formatMinor(cashOut, currency)}`}
          {note && <span className="text-ivory"> · {note}</span>}
        </span>
      </span>
      {net !== null && <Net amount={net} currency={currency} />}
    </>
  );
}
