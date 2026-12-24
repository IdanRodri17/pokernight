"use client";

import { ChipColors } from "@/lib/chip";
import { HandForm } from "@/lib/hand-form";
import { ScreenState } from "@/lib/states";
import { useApiSend } from "@/lib/use-api";

import { useHand } from "../hand";

export function EditHand({ handId }: { handId: string }) {
  const { hand, table, error, mutate } = useHand(handId);
  const send = useApiSend();

  if (!hand) {
    return (
      <ScreenState
        error={error}
        missing="This hand doesn't exist, or it isn't yours."
        back={{ href: "/app", label: "Your tables" }}
        onRetry={() => mutate()}
      />
    );
  }

  const members = table?.members ?? [];
  const ids = members.map((m) => m.user_id);
  return (
    <ChipColors ids={ids}>
      <HandForm
        key={JSON.stringify(hand)} // a newer version may arrive after a cached one
        title="Change a hand"
        back={{ href: `/app/hands/${handId}`, label: "Back to the hand" }}
        groupId={hand.group_id}
        currency={hand.currency}
        people={members}
        start={{
          ...hand,
          // The API only links players who are still at the table; others keep their name.
          players: hand.players.map((p) =>
            p.user_id && ids.includes(p.user_id) ? p : { ...p, user_id: null },
          ),
        }}
        save={({ saved_to_personal, ...changed }) =>
          send("PATCH", `/hands/${handId}`, { ...changed, save_to_personal: saved_to_personal })
        }
      />
    </ChipColors>
  );
}
