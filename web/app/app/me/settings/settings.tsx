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
import { useDownload } from "@/lib/use-download";
import { type Me, useMe } from "@/lib/use-me";

import { DeleteAccountSheet } from "./delete-account-sheet";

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

      <YourData isDemo={me?.is_demo ?? false} />

      {signOut.error && <ErrorNote>{signOut.error}</ErrorNote>}
      <button
        type="button"
        onClick={() => signOut.run(() => leave("/login"))}
        disabled={signOut.busy}
        className={SECONDARY}
      >
        Sign out
      </button>
    </Screen>
  );
}

function YourData({ isDemo }: { isDemo: boolean }) {
  const download = useDownload();
  const { run, busy, error } = useAction();
  const [deleting, setDeleting] = useState(false);
  const row = "flex min-h-14 w-full items-center gap-3 px-4 text-left transition hover:bg-raised";

  return (
    <section>
      <h2 className="mb-2 px-1 font-semibold">Your data</h2>
      <ul className="divide-y divide-white/8 overflow-hidden rounded-3xl bg-panel">
        <li>
          <Link href="/privacy" className={row}>
            <span className="flex-1">What we store about you</span>
            <Icon name="next" size={18} className="text-faint" />
          </Link>
        </li>
        <li>
          <button
            type="button"
            disabled={busy}
            onClick={() => run(() => download("/me/export", "my-pokernight-data.json"))}
            className={row}
          >
            <span className="flex-1">Download all of it</span>
            <Icon name="download" size={18} className="text-faint" />
          </button>
        </li>
        {/* It takes a password, which a visitor never saw. A demo is deleted by itself. */}
        {!isDemo && (
          <li>
            <button type="button" onClick={() => setDeleting(true)} className={row}>
              <span className="flex-1">Delete my account</span>
              <Icon name="trash" size={18} className="text-faint" />
            </button>
          </li>
        )}
      </ul>
      {error && (
        <div className="mt-3">
          <ErrorNote>{error}</ErrorNote>
        </div>
      )}
      {deleting && <DeleteAccountSheet onClose={() => setDeleting(false)} />}
    </section>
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
