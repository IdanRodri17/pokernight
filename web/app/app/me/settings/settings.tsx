"use client";

import Link from "next/link";
import { useState } from "react";

import { leave } from "@/lib/api";
import { PRIMARY, SECONDARY } from "@/lib/button";
import { Chip } from "@/lib/chip";
import { CURRENCIES } from "@/lib/currencies";
import { Field, INPUT } from "@/lib/field";
import { Icon } from "@/lib/icons";
import { Name } from "@/lib/name";
import { Screen } from "@/lib/screen";
import { ErrorNote, Loading } from "@/lib/states";
import { useAction, useApiSend } from "@/lib/use-api";
import { type Me, useMe } from "@/lib/use-me";

export function Settings() {
  const { data: me, error, mutate } = useMe();
  const signOut = useAction();
  const [saved, setSaved] = useState(false);

  return (
    <Screen tab="you" title="You">
      {error ? (
        <ErrorNote>{error.message}</ErrorNote>
      ) : !me ? (
        <Loading />
      ) : (
        <>
          <div className="flex items-center gap-4 px-1">
            <Chip id={me.id} name={me.display_name} size={76} />
            <div className="min-w-0">
              <Name className="text-xl font-bold tracking-tight">{me.display_name}</Name>
              <p className="truncate text-[15px] text-muted">{me.email}</p>
            </div>
          </div>
          <ProfileForm
            key={JSON.stringify(me)}
            me={me}
            saved={saved}
            onSaved={(changed) => {
              setSaved(true);
              mutate(changed, false);
            }}
          />
        </>
      )}

      <div className="flex flex-col gap-3 border-t border-white/10 pt-6">
        {signOut.error && <ErrorNote>{signOut.error}</ErrorNote>}
        <button
          type="button"
          onClick={() => signOut.run(() => leave("/login"))}
          disabled={signOut.busy}
          className={SECONDARY}
        >
          Sign out
        </button>
        <Link
          href="/privacy"
          className="self-center px-3 py-2 text-sm text-muted underline underline-offset-4 hover:text-ivory"
        >
          What we store about you
        </Link>
      </div>
    </Screen>
  );
}

function ProfileForm({
  me,
  saved,
  onSaved,
}: {
  me: Me;
  saved: boolean;
  onSaved: (me: Me) => void;
}) {
  const send = useApiSend();
  const { run, busy, error } = useAction();
  const [name, setName] = useState(me.display_name);
  const [currency, setCurrency] = useState(me.currency);
  const changed = (name.trim() && name.trim() !== me.display_name) || currency !== me.currency;

  function save(e: React.FormEvent) {
    e.preventDefault();
    run(async () =>
      onSaved(
        await send<Me>("PATCH", "/me", { display_name: name.trim() || undefined, currency }),
      ),
    );
  }

  return (
    <form onSubmit={save} className="flex flex-col gap-5">
      <Field label="Your name">
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={80}
          dir="auto"
          autoComplete="nickname"
          className={INPUT}
        />
      </Field>
      <Field
        label="Your currency"
        hint="For your own hands and results. Every table keeps its own currency."
      >
        <select
          value={currency}
          onChange={(e) => setCurrency(e.target.value)}
          className={`${INPUT} min-h-12`}
        >
          {CURRENCIES.map((c) => (
            <option key={c.code} value={c.code} className="bg-panel">
              {c.label}
            </option>
          ))}
        </select>
      </Field>
      {error && <ErrorNote>{error}</ErrorNote>}
      <button type="submit" disabled={busy || !changed} className={PRIMARY}>
        {busy ? (
          "Saving…"
        ) : saved && !changed ? (
          <>
            <Icon name="check" size={18} /> Saved
          </>
        ) : (
          "Save"
        )}
      </button>
    </form>
  );
}
