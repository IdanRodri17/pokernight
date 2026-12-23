"use client";

import { useSession } from "next-auth/react";
import { useCallback, useEffect, useState } from "react";

import { apiFetch } from "@/lib/api";
import { formatMinor } from "@/lib/money";

type Settlement = {
  id: string;
  from_user_id: string;
  from_name: string;
  to_user_id: string;
  to_name: string;
  amount: number;
  status: string;
  paid_at: string | null;
};

export function Settlements({
  sessionId,
  currency,
  isHost,
}: {
  sessionId: string;
  currency: string;
  isHost: boolean;
}) {
  const { data } = useSession();
  const token = data?.accessToken;
  const myId = data?.user?.id;
  const [settlements, setSettlements] = useState<Settlement[] | null>(null);
  const [openSettle, setOpenSettle] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!token) return;
    const res = await apiFetch(`/sessions/${sessionId}/settlements`, token);
    if (res.ok) setSettlements(await res.json());
  }, [token, sessionId]);

  useEffect(() => {
    load();
  }, [load]);

  async function toggle(s: Settlement) {
    const next = s.status === "paid" ? "pending" : "paid";
    const res = await apiFetch(`/settlements/${s.id}`, token, {
      method: "PATCH",
      body: JSON.stringify({ status: next }),
    });
    if (res.ok) {
      const updated: Settlement = await res.json();
      setSettlements((prev) =>
        prev ? prev.map((x) => (x.id === updated.id ? updated : x)) : null,
      );
    }
  }

  function canEdit(s: Settlement) {
    return isHost || s.from_user_id === myId || s.to_user_id === myId;
  }

  function copyAmount(s: Settlement) {
    navigator.clipboard?.writeText((s.amount / 100).toFixed(2));
    setCopied(s.id);
    setTimeout(() => setCopied(null), 1500);
  }

  if (!settlements) return null;

  if (settlements.length === 0) {
    return (
      <section>
        <h2 className="mb-2 text-sm font-semibold text-neutral-400">Settle up</h2>
        <p className="rounded-lg border border-neutral-800 bg-neutral-900/40 px-4 py-5 text-center text-sm text-neutral-400">
          Everyone broke even — nothing to settle. 🎉
        </p>
      </section>
    );
  }

  const pending = settlements.filter((s) => s.status !== "paid").length;

  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-sm font-semibold text-neutral-400">
        Settle up{pending === 0 ? " — all paid ✓" : ` (${pending} pending)`}
      </h2>
      <ul className="flex flex-col gap-2">
        {settlements.map((s) => {
          const iPay = s.from_user_id === myId;
          const paid = s.status === "paid";
          const major = (s.amount / 100).toFixed(2);
          return (
            <li
              key={s.id}
              className={`rounded-lg border p-3 ${
                paid
                  ? "border-emerald-700/40 bg-emerald-500/5"
                  : "border-neutral-800 bg-neutral-900/60"
              }`}
            >
              <div className="flex items-center justify-between">
                {/* bdi keeps each name on its own side of the arrow. Without it, two
                    Hebrew names swap places and the arrow points at the payer. */}
                <span className="text-sm">
                  <bdi className={iPay ? "font-semibold text-amber-200" : "font-medium"}>
                    {iPay ? "You" : s.from_name}
                  </bdi>
                  <span className="text-neutral-500"> → </span>
                  <bdi className="font-medium">
                    {s.to_user_id === myId ? "you" : s.to_name}
                  </bdi>
                </span>
                <span className="font-semibold">{formatMinor(s.amount, currency)}</span>
              </div>

              <div className="mt-2 flex items-center gap-2">
                {iPay && !paid && (
                  <button
                    onClick={() => setOpenSettle(openSettle === s.id ? null : s.id)}
                    className="rounded-md bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-black transition hover:bg-emerald-400"
                  >
                    Settle up
                  </button>
                )}
                {canEdit(s) ? (
                  <button
                    onClick={() => toggle(s)}
                    className={`rounded-md border px-3 py-1.5 text-xs font-medium transition ${
                      paid
                        ? "border-neutral-700 text-neutral-400 hover:bg-neutral-900"
                        : "border-emerald-600/50 text-emerald-300 hover:bg-emerald-500/10"
                    }`}
                  >
                    {paid ? "✓ Paid — undo" : "Mark paid"}
                  </button>
                ) : (
                  paid && <span className="text-xs text-emerald-400">✓ Paid</span>
                )}
              </div>

              {openSettle === s.id && iPay && !paid && (
                <div className="mt-2 flex flex-wrap items-center gap-2 border-t border-neutral-800 pt-2 text-xs">
                  <span className="text-neutral-500">
                    Pay {s.to_name} {formatMinor(s.amount, currency)} in your app:
                  </span>
                  <button
                    onClick={() => copyAmount(s)}
                    className="rounded border border-neutral-700 px-2 py-1 transition hover:bg-neutral-800"
                  >
                    {copied === s.id ? "Copied!" : "Copy amount"}
                  </button>
                  <a
                    href={`https://venmo.com/?txn=pay&amount=${major}&note=PokerNight`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="rounded border border-neutral-700 px-2 py-1 transition hover:bg-neutral-800"
                  >
                    Venmo
                  </a>
                  <a
                    href="https://www.paypal.com/myaccount/transfer/homepage/pay"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="rounded border border-neutral-700 px-2 py-1 transition hover:bg-neutral-800"
                  >
                    PayPal
                  </a>
                  <span className="text-neutral-600">then tap “Mark paid”.</span>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
