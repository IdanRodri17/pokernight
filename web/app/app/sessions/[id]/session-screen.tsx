"use client";

import { useState } from "react";

import { ICON } from "@/lib/button";
import { ChipColors } from "@/lib/chip";
import { Icon } from "@/lib/icons";
import { NameForm } from "@/lib/name-form";
import { Sheet } from "@/lib/sheet";
import { ErrorNote, ScreenState } from "@/lib/states";
import { useAction, useApi, useApiSend } from "@/lib/use-api";

import { ClosedNight } from "./closed-night";
import { type Night, type Write, inSeatOrder } from "./night";
import { OpenNight } from "./open-night";

/** While a night is open several phones edit it, so keep checking for changes. */
const LIVE_REFRESH_MS = 10_000;

export function SessionScreen({ sessionId }: { sessionId: string }) {
  const {
    data,
    error,
    mutate,
  } = useApi<Night>(`/sessions/${sessionId}`, {
    refreshInterval: (latest) => (latest?.status === "open" ? LIVE_REFRESH_MS : 0),
  });
  const send = useApiSend();
  const [renaming, setRenaming] = useState(false);

  const write: Write = async (method, path, body) => {
    const after = await send<Night>(method, path, body);
    await mutate(after, { revalidate: false });
    return after;
  };

  if (!data) {
    return (
      <ScreenState
        error={error}
        missing="This night doesn't exist, or you're not one of the table's players."
        back={{ href: "/app", label: "Your tables" }}
        onRetry={() => mutate()}
      />
    );
  }

  const night = { ...data, players: inSeatOrder(data.players, data.members) };
  const rename = night.can_rename && (
    <button
      type="button"
      onClick={() => setRenaming(true)}
      aria-label="Name this night"
      className={ICON}
    >
      <Icon name="pencil" size={22} />
    </button>
  );
  return (
    <ChipColors ids={night.members.map((m) => m.user_id)}>
      {night.status === "open" ? (
        <OpenNight night={night} write={write} refresh={mutate} action={rename} />
      ) : (
        <ClosedNight night={night} action={rename} />
      )}
      {renaming && (
        <RenameSheet
          title={night.title ?? ""}
          onSave={(title) => write("PATCH", `/sessions/${sessionId}`, { title })}
          onClose={() => setRenaming(false)}
        />
      )}
    </ChipColors>
  );
}

function RenameSheet({
  title,
  onSave,
  onClose,
}: {
  title: string;
  onSave: (title: string) => Promise<unknown>;
  onClose: () => void;
}) {
  const { run, error } = useAction();
  return (
    <Sheet title="Name this night" onClose={onClose}>
      <NameForm
        label="Name"
        value={title}
        placeholder="Hanukkah special"
        maxLength={120}
        onSave={(name) =>
          run(async () => {
            await onSave(name);
            onClose();
          })
        }
      />
      {error && (
        <div className="mt-3">
          <ErrorNote>{error}</ErrorNote>
        </div>
      )}
    </Sheet>
  );
}
