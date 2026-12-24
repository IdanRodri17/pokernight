"use client";

import { ChipColors } from "@/lib/chip";
import { EMPTY_HAND, HandForm, newPlayer } from "@/lib/hand-form";
import { seatName } from "@/lib/hand-table";
import { ScreenState } from "@/lib/states";
import { useApi, useApiSend } from "@/lib/use-api";

import type { Night } from "../night";

export function LogHand({ nightId }: { nightId: string }) {
  const { data: night, error, mutate } = useApi<Night>(`/sessions/${nightId}`);
  const send = useApiSend();
  const back = { href: `/app/sessions/${nightId}`, label: "Back to the night" };

  if (!night) {
    return (
      <ScreenState
        error={error}
        missing="This night doesn't exist, or you're not one of the table's players."
        back={{ href: "/app", label: "Your tables" }}
        onRetry={() => mutate()}
      />
    );
  }

  const me = night.players.find((p) => p.is_me);
  const others = night.players.filter((p) => !p.is_me);
  const playing = new Set(night.players.map((p) => p.user_id));
  return (
    <ChipColors ids={night.members.map((m) => m.user_id)}>
      <HandForm
        title="Log a hand"
        back={back}
        groupId={night.group_id}
        currency={night.currency}
        people={[...night.players, ...night.members.filter((m) => !playing.has(m.user_id))]}
        start={{
          ...EMPTY_HAND,
          players: [
            me ? newPlayer(me.display_name, me.user_id) : newPlayer(seatName(0)),
            others.length === 1
              ? newPlayer(others[0].display_name, others[0].user_id)
              : newPlayer(seatName(1)),
          ],
        }}
        save={({ saved_to_personal, ...hand }) =>
          send("POST", `/groups/${night.group_id}/hands`, {
            ...hand,
            session_id: night.id,
            save_to_personal: saved_to_personal,
          })
        }
      />
    </ChipColors>
  );
}
