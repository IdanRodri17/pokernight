"use client";

import { useState } from "react";

import { DANGER, ICON, SMALL } from "@/lib/button";
import { Chip, ChipColors } from "@/lib/chip";
import { INPUT } from "@/lib/field";
import { Icon } from "@/lib/icons";
import { Name } from "@/lib/name";
import { NameForm } from "@/lib/name-form";
import type { Member } from "@/lib/people";
import { Screen } from "@/lib/screen";
import { Sheet } from "@/lib/sheet";
import { ErrorNote, ScreenState } from "@/lib/states";
import { useAction, useApiSend } from "@/lib/use-api";
import { useUserId } from "@/lib/use-user-id";

import { useGroup } from "../group";

export function GroupSettings({ groupId }: { groupId: string }) {
  const myId = useUserId();
  const { data: group, error: loadError, mutate } = useGroup(groupId);
  const send = useApiSend();
  const { run, busy, error } = useAction();
  const [guest, setGuest] = useState("");
  const [removing, setRemoving] = useState<Member | null>(null);

  const back = { href: `/app/groups/${groupId}`, label: "Back to the table" };
  if (!group) {
    return (
      <ScreenState
        error={loadError}
        missing="This table doesn't exist, or you're not one of its players."
        back={{ href: "/app", label: "Your tables" }}
        onRetry={() => mutate()}
      />
    );
  }
  const isHost = group.members.some((m) => m.user_id === myId && m.role === "host");

  const save = (action: () => Promise<unknown>) =>
    run(async () => {
      await action();
      await mutate();
    });

  function addGuest(e: React.FormEvent) {
    e.preventDefault();
    const name = guest.trim();
    if (!name) return;
    save(async () => {
      await send("POST", `/groups/${groupId}/members/guest`, { display_name: name });
      setGuest("");
    });
  }

  return (
    <Screen title="Table settings" subtitle={group.name} back={back}>
      {error && <ErrorNote>{error}</ErrorNote>}

      {isHost && (
        <NameForm
          key={group.name}
          label="Name of the table"
          value={group.name}
          maxLength={80}
          onSave={(name) => save(() => send("PATCH", `/groups/${groupId}`, { name }))}
        />
      )}

      <section>
        <h2 className="mb-1 px-1 font-semibold">Players</h2>
        <ChipColors ids={group.members.map((m) => m.user_id)}>
          <ul>
            {group.members.map((m) => (
              <li key={m.user_id} className="flex min-h-14 items-center gap-3 px-1 py-1.5">
                <Chip id={m.user_id} name={m.display_name} />
                <span className="min-w-0 flex-1">
                  <Name className="font-medium">{m.display_name}</Name>
                  {(m.role === "host" || m.is_guest || m.user_id === myId) && (
                    <span className="text-sm text-muted">
                      {[
                        m.user_id === myId && "You",
                        m.role === "host" && "Host",
                        m.is_guest && "Guest",
                      ]
                        .filter(Boolean)
                        .join(", ")}
                    </span>
                  )}
                </span>
                {isHost && m.user_id !== myId && (
                  <button
                    type="button"
                    onClick={() => setRemoving(m)}
                    aria-label={`Remove ${m.display_name}`}
                    className={`${ICON} -mr-2 text-faint hover:text-down`}
                  >
                    <Icon name="close" size={20} />
                  </button>
                )}
              </li>
            ))}
          </ul>
        </ChipColors>

        {isHost && (
          <form onSubmit={addGuest} className="mt-4">
            <label className="block">
              <span className="block font-medium">Add a guest</span>
              <span className="mb-2 block text-[15px] text-muted">
                Somebody who plays without the app. You enter their numbers.
              </span>
              <span className="flex gap-2">
                <input
                  value={guest}
                  onChange={(e) => setGuest(e.target.value)}
                  placeholder="Their name"
                  maxLength={80}
                  dir="auto"
                  className={INPUT}
                />
                <button type="submit" disabled={busy || !guest.trim()} className={SMALL}>
                  Add
                </button>
              </span>
            </label>
          </form>
        )}
      </section>

      {removing && (
        <Sheet
          title={
            <>
              Remove <bdi>{removing.display_name}</bdi>?
            </>
          }
          onClose={() => setRemoving(null)}
        >
          <p className="mb-5 text-[15px] text-muted">
            Their past results stay in the standings.{" "}
            {!removing.is_guest && "They can come back with the invite code."}
          </p>
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              save(() => send("DELETE", `/groups/${groupId}/members/${removing.user_id}`));
              setRemoving(null);
            }}
            className={`${DANGER} w-full`}
          >
            Remove from the table
          </button>
        </Sheet>
      )}
    </Screen>
  );
}
