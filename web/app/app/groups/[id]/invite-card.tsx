"use client";

import { QRCodeSVG } from "qrcode.react";
import { useState } from "react";

import { FELT_SOFT } from "@/lib/felt";
import { ErrorNote } from "@/lib/states";
import { useAction, useApiSend } from "@/lib/use-api";

type Group = { id: string; name: string; invite_code: string; currency: string };

const BUTTON =
  "rounded-lg border border-neutral-700 px-2 py-2.5 text-sm font-medium text-neutral-200 transition hover:border-neutral-600 disabled:opacity-50";

const inviteLink = (code: string) => new URL(`/join/${code}`, window.location.origin).href;

/** How friends get in: a link to send, a QR code to scan at the table, or the code. */
export function InviteCard({
  group,
  isHost,
  onReplaced,
}: {
  group: Group;
  isHost: boolean;
  onReplaced: () => Promise<unknown>;
}) {
  const send = useApiSend();
  const { run, busy, error } = useAction();
  const [copied, setCopied] = useState(false);
  const [showQr, setShowQr] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const canShare = typeof navigator !== "undefined" && "share" in navigator;

  async function copy() {
    const link = inviteLink(group.invite_code);
    if (!navigator.clipboard) {
      // Browsers only offer the clipboard on https, so not on a home network address.
      window.prompt("Copy the invite link:", link);
      return;
    }
    await navigator.clipboard.writeText(link);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  function share() {
    navigator
      .share({ title: `Join ${group.name} on PokerNight`, url: inviteLink(group.invite_code) })
      .catch(() => {}); // they closed the share sheet
  }

  function replaceCode() {
    run(async () => {
      await send("POST", `/groups/${group.id}/invite-code`);
      setConfirming(false);
      await onReplaced();
    });
  }

  return (
    <section
      className="flex flex-col gap-3 rounded-xl border border-emerald-900/30 p-4"
      style={{ background: FELT_SOFT }}
    >
      <div>
        <p className="text-xs text-neutral-500">Invite code · {group.currency}</p>
        <p className="mt-1 font-mono text-xl tracking-[0.3em] text-emerald-300">
          {group.invite_code}
        </p>
      </div>

      <div className="flex gap-2 [&>button]:flex-1">
        {canShare && (
          <button type="button" onClick={share} className={BUTTON}>
            Share link
          </button>
        )}
        <button type="button" onClick={() => run(copy)} className={BUTTON}>
          {copied ? "Copied!" : "Copy link"}
        </button>
        <button
          type="button"
          onClick={() => setShowQr((shown) => !shown)}
          aria-expanded={showQr}
          className={BUTTON}
        >
          {showQr ? "Hide QR" : "QR code"}
        </button>
      </div>

      {showQr && (
        <div className="flex flex-col items-center gap-2 rounded-xl bg-white p-4">
          <QRCodeSVG
            value={inviteLink(group.invite_code)}
            title={`QR code that opens the invite to ${group.name}`}
            className="h-auto w-full max-w-52"
          />
          <p className="text-sm font-medium text-neutral-900">Scan to join</p>
        </div>
      )}

      {confirming ? (
        <div className="flex flex-col gap-2">
          <p className="text-sm text-neutral-400">
            The current link and code will stop working. People already in the group stay.
          </p>
          <div className="flex gap-2 [&>button]:flex-1">
            <button type="button" onClick={replaceCode} disabled={busy} className={BUTTON}>
              Replace it
            </button>
            <button type="button" onClick={() => setConfirming(false)} className={BUTTON}>
              Keep it
            </button>
          </div>
        </div>
      ) : (
        <p className="text-xs text-neutral-500">
          Friends open the link and they&apos;re in.
          {isHost && (
            <>
              {" "}
              <button
                type="button"
                onClick={() => setConfirming(true)}
                className="py-1 underline decoration-neutral-700 underline-offset-4 transition hover:text-neutral-300"
              >
                Replace this link
              </button>
            </>
          )}
        </p>
      )}
      {error && <ErrorNote>{error}</ErrorNote>}
    </section>
  );
}
