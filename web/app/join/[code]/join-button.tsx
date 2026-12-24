"use client";

import { useRouter } from "next/navigation";

import { PRIMARY } from "@/lib/button";
import { ErrorNote } from "@/lib/states";
import { useAction, useApiSend } from "@/lib/use-api";

export function JoinButton({ code, name }: { code: string; name: string }) {
  const router = useRouter();
  const send = useApiSend();
  const { run, busy, error } = useAction();

  function join() {
    run(async () => {
      // Whoever already plays here simply lands at the table.
      const group = await send<{ id: string }>("POST", "/groups/join", { invite_code: code });
      router.push(`/app/groups/${group.id}`);
    });
  }

  return (
    <div className="flex flex-col gap-3">
      {error && <ErrorNote>{error}</ErrorNote>}
      <button type="button" onClick={join} disabled={busy} className={PRIMARY}>
        Take your seat
      </button>
      <p className="text-center text-[15px] break-words text-muted">
        You play as <bdi className="text-ivory">{name}</bdi>
      </p>
    </div>
  );
}
