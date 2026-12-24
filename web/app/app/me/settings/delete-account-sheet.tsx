"use client";

import { useState } from "react";

import { leave } from "@/lib/api";
import { DANGER } from "@/lib/button";
import { Field, INPUT } from "@/lib/field";
import { Sheet } from "@/lib/sheet";
import { ErrorNote } from "@/lib/states";
import { useAction, useApi, useApiSend } from "@/lib/use-api";

type Preview = { tables: { table: string; new_host: string | null }[] };

/** Deleting an account can't be undone, so first say exactly what will happen. */
export function DeleteAccountSheet({ onClose }: { onClose: () => void }) {
  const preview = useApi<Preview>("/me/deletion");
  const send = useApiSend();
  const { run, busy, error } = useAction();
  const [password, setPassword] = useState("");

  function remove(e: React.FormEvent) {
    e.preventDefault();
    run(async () => {
      await send("POST", "/me/deletion", { password });
      await leave("/delete-account/done");
    });
  }

  return (
    <Sheet title="Delete your account?" onClose={onClose}>
      <form onSubmit={remove} className="flex flex-col gap-5">
        <ul className="flex list-disc flex-col gap-2 pl-5 text-muted marker:text-faint">
          <li>
            Your login, your own games and hands, your comments and your answers to planned games
            are deleted at once. Nobody can bring them back.
          </li>
          <li>
            Nights with others stay, because they are part of their results too. Your name there
            becomes “Deleted player”.
          </li>
          {preview.data?.tables.map(({ table, new_host }, i) => (
            <li key={i} className="text-ivory">
              {new_host ? (
                <>
                  <bdi>{new_host}</bdi> becomes the host of <bdi>{table}</bdi>.
                </>
              ) : (
                <>
                  <bdi>{table}</bdi> is deleted with all its nights, because nobody else there has an
                  account.
                </>
              )}
            </li>
          ))}
        </ul>
        <Field label="Your password">
          <input
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className={INPUT}
          />
        </Field>
        {(error ?? preview.error) && <ErrorNote>{error ?? preview.error?.message}</ErrorNote>}
        <button type="submit" disabled={busy || !password || !preview.data} className={DANGER}>
          {busy ? "Deleting…" : "Delete my account"}
        </button>
      </form>
    </Sheet>
  );
}
