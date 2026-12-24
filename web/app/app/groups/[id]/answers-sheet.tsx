"use client";

import { useState } from "react";

import { DANGER, QUIET, SECONDARY } from "@/lib/button";
import { Chip } from "@/lib/chip";
import { ANSWERS, type Answer, type GameNight } from "@/lib/game-nights";
import { Name } from "@/lib/name";
import { Sheet } from "@/lib/sheet";
import { ErrorNote } from "@/lib/states";
import { useAction, useApiSend } from "@/lib/use-api";
import { useUserId } from "@/lib/use-user-id";

import { PlanSheet } from "./plan-sheet";

const ORDER = ["going", "maybe", null, "out"];

/** Everybody's answer. The host can fill in the others': guests have no phone in this,
 *  and some friends just call. */
export function AnswersSheet({
  game,
  isHost,
  busy,
  error,
  onAnswer,
  refresh,
  onPlan,
  onClose,
}: {
  game: GameNight;
  isHost: boolean;
  busy: boolean;
  error: string | null;
  onAnswer: (userId: string, answer: Answer) => void;
  refresh: () => Promise<unknown>;
  /** Plan one more, next to this one. */
  onPlan: () => void;
  onClose: () => void;
}) {
  const myId = useUserId();
  const send = useApiSend();
  const cancelling = useAction();
  const [step, setStep] = useState<"answers" | "change" | "cancel">("answers");
  // Sorted once, so that nobody moves away while their answer is filled in.
  const [order] = useState(() =>
    [...game.players]
      .sort((a, b) => ORDER.indexOf(a.answer) - ORDER.indexOf(b.answer))
      .map((p) => p.user_id),
  );
  const players = [...game.players].sort(
    (a, b) => order.indexOf(a.user_id) - order.indexOf(b.user_id),
  );

  if (step === "change") {
    return <PlanSheet groupId={game.group_id} game={game} refresh={refresh} onClose={onClose} />;
  }
  if (step === "cancel") {
    return (
      <Sheet title="Cancel this game?" onClose={onClose}>
        <p className="mb-5 text-[15px] text-muted">
          It disappears for everybody, together with their answers.
        </p>
        {cancelling.error && (
          <div className="mb-3">
            <ErrorNote>{cancelling.error}</ErrorNote>
          </div>
        )}
        <button
          type="button"
          disabled={cancelling.busy}
          onClick={() =>
            cancelling.run(async () => {
              await send("DELETE", `/game-nights/${game.id}`);
              await refresh();
            })
          }
          className={`${DANGER} w-full`}
        >
          Cancel the game
        </button>
      </Sheet>
    );
  }

  return (
    <Sheet title="Who is in?" onClose={onClose}>
      <ul className="-mt-1">
        {players.map((p) => (
          <li key={p.user_id} className="flex min-h-14 items-center gap-3">
            <Chip
              id={p.user_id}
              name={p.display_name}
              size={38}
              className={p.answer === "out" ? "opacity-45" : ""}
            />
            <span className="min-w-0 flex-1">
              <Name className="font-medium">{p.user_id === myId ? "You" : p.display_name}</Name>
            </span>
            {isHost ? (
              <select
                value={p.answer ?? ""}
                disabled={busy}
                aria-label={p.user_id === myId ? "Your answer" : `Answer of ${p.display_name}`}
                onChange={(e) => onAnswer(p.user_id, e.target.value as Answer)}
                className="min-h-10 rounded-full bg-raised px-3 text-[15px] outline-none focus-visible:ring-2 focus-visible:ring-ivory"
              >
                {p.answer === null && <option value="">No answer</option>}
                {ANSWERS.map(({ value, label }) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            ) : (
              <span className={`shrink-0 text-[15px] ${p.answer ? "" : "text-faint"}`}>
                {ANSWERS.find((a) => a.value === p.answer)?.label ?? "No answer"}
              </span>
            )}
          </li>
        ))}
      </ul>
      {error && (
        <div className="mt-3">
          <ErrorNote>{error}</ErrorNote>
        </div>
      )}
      <div className="mt-4 flex flex-col gap-1">
        {game.can_edit && (
          <button type="button" onClick={() => setStep("change")} className={SECONDARY}>
            Change the time or place
          </button>
        )}
        <div className="flex flex-wrap justify-center">
          {game.can_edit && (
            <button type="button" onClick={() => setStep("cancel")} className={QUIET}>
              Cancel this game
            </button>
          )}
          <button type="button" onClick={onPlan} className={QUIET}>
            Plan another one
          </button>
        </div>
      </div>
    </Sheet>
  );
}
