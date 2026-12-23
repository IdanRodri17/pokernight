"use client";

import { useState } from "react";

import { equityNeeded, percent } from "@/lib/odds";

/** Is the call worth its price? Compares your chance with the share you pay for. */
export function PotOdds({ equity, outs }: { equity?: number; outs?: number | null }) {
  const [pot, setPot] = useState("");
  const [call, setCall] = useState("");
  const needed = equityNeeded(Number(pot), Number(call));

  return (
    <section>
      <h2 className="mb-2 text-sm font-semibold text-neutral-400">Is the call worth it?</h2>
      <div className="grid grid-cols-2 gap-3">
        <Amount label="Pot, with their bet" value={pot} onChange={setPot} />
        <Amount label="Your call" value={call} onChange={setCall} />
      </div>
      {needed !== null && (
        <div className="mt-3 rounded-lg border border-neutral-800 bg-neutral-900/40 px-4 py-3 text-sm text-neutral-300">
          <p>
            You pay {call} to win {pot}, so you need to win{" "}
            <strong className="text-neutral-100">{percent(needed)}</strong> of the time to break
            even.
          </p>
          {equity !== undefined && (
            <p className="mt-1">
              {outs ? `With ${outs} ${outs === 1 ? "out" : "outs"} you` : "You"} have{" "}
              <strong className="text-emerald-300">{percent(equity)}</strong>:{" "}
              {equity >= needed
                ? "calling wins chips in the long run."
                : "calling loses chips in the long run."}
            </p>
          )}
        </div>
      )}
    </section>
  );
}

function Amount({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="flex flex-col gap-1 text-xs text-neutral-400">
      {label}
      <input
        type="number"
        inputMode="decimal"
        min="0"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="rounded-lg border border-neutral-800 bg-neutral-900 px-3 py-2.5 text-sm text-neutral-100 outline-none focus:border-neutral-600"
      />
    </label>
  );
}
