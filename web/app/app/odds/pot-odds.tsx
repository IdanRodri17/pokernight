"use client";

import { useState } from "react";

import { Field } from "@/lib/field";
import { formatMinor, toMinor } from "@/lib/money";
import { MoneyInput } from "@/lib/money-input";
import { equityNeeded, percent } from "@/lib/odds";

/** Is the call worth its price? Compares the chance to win with the share you pay for. */
export function PotOdds({ currency, chance }: { currency: string; chance?: number }) {
  const [pot, setPot] = useState("");
  const [call, setCall] = useState("");
  const [inPot, price] = [toMinor(pot), toMinor(call)];
  const needed = inPot && price ? equityNeeded(inPot, price) : null;

  return (
    <section>
      <h2 className="mb-3 font-semibold">Is the call worth it?</h2>
      <div className="grid grid-cols-2 items-end gap-3">
        <Field label="In the pot">
          <MoneyInput
            currency={currency}
            value={pot}
            onChange={(e) => setPot(e.target.value)}
            placeholder="0"
          />
        </Field>
        <Field label="Your call">
          <MoneyInput
            currency={currency}
            value={call}
            onChange={(e) => setCall(e.target.value)}
            placeholder="0"
          />
        </Field>
      </div>
      <p aria-live="polite" className="mt-3 text-[15px] text-muted">
        {!needed || !inPot || !price ? (
          "The pot includes the bet you're facing."
        ) : (
          <>
            You pay {formatMinor(price, currency)} to win {formatMinor(inPot, currency)}, so you need
            to win <Chance>{needed}</Chance> of the time.
            {chance !== undefined && (
              <>
                {" "}
                You win <Chance>{chance}</Chance>:{" "}
                {chance >= needed
                  ? "calling wins money in the long run."
                  : "calling loses money in the long run."}
              </>
            )}
          </>
        )}
      </p>
    </section>
  );
}

const Chance = ({ children }: { children: number }) => (
  <strong className="font-semibold text-ivory">{percent(children)}</strong>
);
