"use client";

import { useRouter } from "next/navigation";

import { ErrorNote } from "@/lib/states";
import { useAction, useApiSend } from "@/lib/use-api";

export function JoinButton({ code, name }: { code: string; name: string }) {
  const router = useRouter();
  const send = useApiSend();
  const { run, busy, error } = useAction();

  function join() {
    run(async () => {
      // Someone who is already in the group simply lands in it.
      const group = await send<{ id: string }>("POST", "/groups/join", { invite_code: code });
      router.push(`/app/groups/${group.id}`);
    });
  }

  return (
    <div className="flex flex-col gap-3">
      <button
        type="button"
        onClick={join}
        disabled={busy}
        className="rounded-lg bg-emerald-500 px-4 py-3 text-sm font-semibold text-black transition hover:bg-emerald-400 disabled:opacity-50"
      >
        {busy ? "Joining…" : "Join the group"}
      </button>
      <p className="truncate text-center text-sm text-neutral-500">
        You&apos;ll join as <bdi className="text-neutral-300">{name}</bdi>
      </p>
      {error && <ErrorNote>{error}</ErrorNote>}
    </div>
  );
}
