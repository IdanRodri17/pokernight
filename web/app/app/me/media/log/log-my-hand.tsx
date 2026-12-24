"use client";

import { EMPTY_HAND, HandForm, newPlayer } from "@/lib/hand-form";
import { seatName } from "@/lib/hand-table";
import { ScreenState } from "@/lib/states";
import { useApiSend } from "@/lib/use-api";
import { useMe } from "@/lib/use-me";

const BACK = { href: "/app/me/media", label: "Your hands" };

/** A hand from a game outside the app, such as a casino. Only I can see it. */
export function LogMyHand() {
  const { data: me, error, mutate } = useMe();
  const send = useApiSend();

  if (!me) {
    return (
      <ScreenState
        error={error}
        missing="Your account doesn't exist any more."
        back={BACK}
        onRetry={() => mutate()}
      />
    );
  }
  return (
    <HandForm
      title="Log a hand"
      back={BACK}
      groupId={null}
      currency={me.currency}
      people={[]}
      start={{ ...EMPTY_HAND, players: [newPlayer(me.display_name), newPlayer(seatName(1))] }}
      save={(hand) => send("POST", "/me/hands", hand)}
    />
  );
}
