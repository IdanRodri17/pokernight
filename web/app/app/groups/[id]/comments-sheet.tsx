"use client";

import { useEffect, useRef, useState } from "react";

import { ICON, PRIMARY } from "@/lib/button";
import { Chip } from "@/lib/chip";
import { INPUT } from "@/lib/field";
import { Icon } from "@/lib/icons";
import { Name } from "@/lib/name";
import type { Person } from "@/lib/people";
import { Sheet } from "@/lib/sheet";
import { ErrorNote, Loading } from "@/lib/states";
import { useAction, useApi, useApiSend } from "@/lib/use-api";
import { useUserId } from "@/lib/use-user-id";

type Comment = Person & { id: string; text: string; can_delete: boolean };

const LIVE_REFRESH_MS = 5_000; // somebody may be answering right now

export function CommentsSheet({
  eventId,
  first,
  onChange,
  onClose,
}: {
  eventId: string;
  /** Nobody has said anything yet, so the only thing to do here is to write. */
  first: boolean;
  onChange: () => Promise<unknown>;
  onClose: () => void;
}) {
  const url = `/feed/${eventId}/comments`;
  const {
    data: comments,
    error: loadError,
    mutate,
  } = useApi<Comment[]>(url, { refreshInterval: LIVE_REFRESH_MS });
  const myId = useUserId();
  const send = useApiSend();
  const { run, busy, error } = useAction();
  const [text, setText] = useState("");

  // In a long conversation the new comment would land out of sight.
  const form = useRef<HTMLFormElement>(null);
  const sent = useRef(false);
  useEffect(() => {
    if (sent.current) form.current?.scrollIntoView({ block: "end" });
    sent.current = false;
  }, [comments]);

  const reload = () => Promise.all([mutate(), onChange()]);

  function post(e: React.FormEvent) {
    e.preventDefault();
    if (!text.trim()) return;
    run(async () => {
      await send("POST", url, { text });
      setText("");
      sent.current = true;
      await reload();
    });
  }

  const remove = (comment: Comment) =>
    run(async () => {
      await send("DELETE", `${url}/${comment.id}`);
      await reload();
    });

  return (
    <Sheet title="Comments" onClose={onClose}>
      {loadError ? (
        <ErrorNote>{loadError.message}</ErrorNote>
      ) : !comments ? (
        <Loading />
      ) : comments.length === 0 ? (
        <p className="text-[15px] text-muted">Nobody has said anything yet.</p>
      ) : (
        <ul className="flex flex-col gap-4">
          {comments.map((c) => (
            <li key={c.id} className="flex items-start gap-3">
              <Chip id={c.user_id} name={c.display_name} size={36} />
              <div className="min-w-0 flex-1">
                <Name className="text-sm text-muted">
                  {c.user_id === myId ? "You" : c.display_name}
                </Name>
                <p dir="auto" className="w-fit max-w-full break-words whitespace-pre-line">
                  {c.text}
                </p>
              </div>
              {c.can_delete && (
                <button
                  type="button"
                  onClick={() => remove(c)}
                  disabled={busy}
                  aria-label="Delete this comment"
                  className={`${ICON} -my-1 -mr-2 text-faint hover:text-ivory`}
                >
                  <Icon name="trash" size={18} />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      <form ref={form} onSubmit={post} className="sticky bottom-0 -mb-6 bg-panel pt-4 pb-6">
        {error && (
          <div className="mb-3">
            <ErrorNote>{error}</ErrorNote>
          </div>
        )}
        <div className="flex gap-2">
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Say something"
            aria-label="Your comment"
            maxLength={500}
            dir="auto"
            enterKeyHint="send"
            data-focus={first || undefined}
            className={INPUT}
          />
          <button type="submit" disabled={busy || !text.trim()} className={PRIMARY}>
            Send
          </button>
        </div>
      </form>
    </Sheet>
  );
}
