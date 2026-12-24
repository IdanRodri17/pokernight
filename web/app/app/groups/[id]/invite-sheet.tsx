"use client";

import { QRCodeSVG } from "qrcode.react";
import { useState } from "react";

import { DANGER, PRIMARY, QUIET, SMALL } from "@/lib/button";
import { CopyButton, ShareButton } from "@/lib/share-buttons";
import { Sheet } from "@/lib/sheet";
import { ErrorNote } from "@/lib/states";
import { useAction, useApiSend } from "@/lib/use-api";
import { useUserId } from "@/lib/use-user-id";

import type { Group } from "./group";

/** How friends get in: they scan it at the table, open the link, or type the code. */
export function InviteSheet({
  group,
  refresh,
  onClose,
}: {
  group: Group;
  refresh: () => Promise<unknown>;
  onClose: () => void;
}) {
  const myId = useUserId();
  const send = useApiSend();
  const { run, busy, error } = useAction();
  const [replacing, setReplacing] = useState(false);
  const isHost = group.members.some((m) => m.user_id === myId && m.role === "host");
  const path = `/join/${group.invite_code}`;

  if (replacing) {
    return (
      <Sheet title="Replace the link and code?" onClose={onClose}>
        <p className="mb-5 text-[15px] text-muted">
          The old ones stop working, wherever they were sent. Everybody at the table stays.
        </p>
        {error && (
          <div className="mb-3">
            <ErrorNote>{error}</ErrorNote>
          </div>
        )}
        <button
          type="button"
          disabled={busy}
          onClick={() =>
            run(async () => {
              await send("POST", `/groups/${group.id}/invite-code`);
              await refresh();
              setReplacing(false);
            })
          }
          className={`${DANGER} w-full`}
        >
          Replace them
        </button>
      </Sheet>
    );
  }

  return (
    <Sheet title="Invite a friend" onClose={onClose}>
      <div className="flex flex-col items-center gap-3 rounded-3xl bg-ivory px-5 pt-6 pb-4 text-room">
        <QRCodeSVG
          value={new URL(path, window.location.origin).href}
          title="QR code that opens the invite"
          fgColor="currentColor"
          bgColor="transparent"
          className="h-auto w-full max-w-48"
        />
        <p className="font-semibold">Scan to sit down</p>
      </div>
      <ShareButton
        text={`There's a seat for you at ${group.name}`}
        path={path}
        label="Send the link"
        className={`${PRIMARY} mt-4 w-full`}
      />
      <div className="mt-4 flex items-center justify-between gap-3 px-1">
        <p>
          <span className="block text-sm text-muted">Or tell them the code</span>
          <span className="text-xl font-bold tracking-[0.2em] select-all">{group.invite_code}</span>
        </p>
        <CopyButton text={group.invite_code} label="Copy" className={SMALL} />
      </div>
      {isHost && (
        <button
          type="button"
          onClick={() => setReplacing(true)}
          className={`${QUIET} mt-3 -mb-2 w-full`}
        >
          Replace the link and code
        </button>
      )}
    </Sheet>
  );
}
