"use client";

import { useState } from "react";

import { PRIMARY, QUIET, SECONDARY, SMALL } from "@/lib/button";
import { Chip } from "@/lib/chip";
import { Icon } from "@/lib/icons";
import { formatMinor, toInput } from "@/lib/money";
import { CopyButton, ShareButton } from "@/lib/share-buttons";
import { nightSummary, reminder, whatsappUrl } from "@/lib/share-text";
import { Sheet } from "@/lib/sheet";
import { ErrorNote, Loading } from "@/lib/states";
import { useAction, useApi, useApiSend } from "@/lib/use-api";
import { useUserId } from "@/lib/use-user-id";

import type { Expense } from "./expenses";
import type { Night } from "./night";

type Payment = {
  id: string;
  from_user_id: string;
  from_name: string;
  to_user_id: string;
  to_name: string;
  amount: number;
  status: string;
};

/** Who pays whom, in as few payments as possible. */
export function Payments({ night, incomplete }: { night: Night; incomplete: boolean }) {
  const myId = useUserId();
  const {
    data: payments,
    error: loadError,
    mutate,
  } = useApi<Payment[]>(`/sessions/${night.id}/settlements`);
  const { data: costs } = useApi<Expense[]>(`/sessions/${night.id}/expenses`);
  const send = useApiSend();
  const { run, busy, error } = useAction();
  const [paying, setPaying] = useState<Payment | null>(null);

  if (loadError) return <ErrorNote>{loadError.message}</ErrorNote>;
  if (!payments) return <Loading />;

  const mark = (payment: Payment, status: "paid" | "pending") =>
    run(async () => {
      await send("PATCH", `/settlements/${payment.id}`, { status });
      await mutate();
      setPaying(null);
    });

  const left = payments.filter((p) => p.status !== "paid").length;

  return (
    <section className="rounded-[28px] bg-panel px-4 py-5 sm:px-5">
      <h2 className="px-1 text-lg font-semibold tracking-tight">
        {payments.length === 0
          ? "Nobody owes anything"
          : left === 0
            ? "Everyone is paid"
            : left === 1
              ? "One payment left"
              : `${left} payments left`}
      </h2>
      {incomplete && (
        <p className="mt-1 px-1 text-[15px] text-muted">
          Somebody never cashed out, so these payments are not the whole story.
        </p>
      )}
      {error && !paying && (
        <div className="mt-3">
          <ErrorNote>{error}</ErrorNote>
        </div>
      )}
      <ul className="mt-2">
        {payments.map((p) => {
          const iPay = p.from_user_id === myId;
          const mine = iPay || p.to_user_id === myId;
          const paid = p.status === "paid";
          return (
            <li key={p.id} className="flex min-h-16 items-center gap-2.5 py-2">
              <span
                className={`flex items-center gap-1 max-[359px]:hidden ${paid ? "opacity-45" : ""}`}
              >
                <Chip id={p.from_user_id} name={p.from_name} size={36} />
                <Icon name="arrow" size={16} className="text-muted" />
                <Chip id={p.to_user_id} name={p.to_name} size={36} />
              </span>
              <span className={`min-w-0 flex-1 ${paid ? "text-faint" : ""}`}>
                <span className="block font-semibold tabular-nums">
                  {formatMinor(p.amount, night.currency)}
                </span>
                {/* bdi keeps each name on its own side. Without it, two Hebrew names
                    swap places and the wrong one seems to pay. */}
                <span className="block text-sm break-words text-muted">
                  <bdi>{iPay ? "You" : p.from_name}</bdi> {iPay ? "pay" : "pays"}{" "}
                  <bdi>{p.to_user_id === myId ? "you" : p.to_name}</bdi>
                </span>
                {(mine || night.is_host) && !iPay && !paid && (
                  <a
                    href={whatsappUrl(reminder(night, p, mine))}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`Remind ${p.from_name}`}
                    className="-mb-2 inline-block pt-1 pb-2 text-sm font-medium underline underline-offset-4"
                  >
                    Remind
                  </a>
                )}
              </span>
              {paid ? (
                <span className="flex items-center text-sm text-muted">
                  <Icon name="check" size={17} className="mr-1" /> Paid
                  {(mine || night.is_host) && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => mark(p, "pending")}
                      className={`${QUIET} -mr-3 underline underline-offset-4`}
                    >
                      Undo
                    </button>
                  )}
                </span>
              ) : iPay ? (
                <button type="button" onClick={() => setPaying(p)} className={SMALL}>
                  Pay
                </button>
              ) : (
                (mine || night.is_host) && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => mark(p, "paid")}
                    className={SMALL}
                  >
                    Mark paid
                  </button>
                )
              )}
            </li>
          );
        })}
      </ul>
      {/* Without the costs, the results and the payments wouldn't seem to match. */}
      {costs && night.players.some((p) => p.net !== null) && (
        <Send summary={nightSummary(night, payments, costs)} path={`/app/sessions/${night.id}`} />
      )}

      {paying && (
        <Sheet
          title={
            <>
              Pay <bdi>{paying.to_name}</bdi>
            </>
          }
          onClose={() => setPaying(null)}
        >
          <p className="text-[44px] leading-none font-bold tracking-tight">
            {formatMinor(paying.amount, night.currency)}
          </p>
          <p className="mt-2 mb-5 text-[15px] text-muted">
            In cash, or with the app you both use. Then tell the others it&apos;s done.
          </p>
          <div className="mb-3 flex flex-wrap gap-2">
            <CopyButton
              text={toInput(paying.amount)}
              label="Copy amount"
              className={`${SECONDARY} flex-1`}
            />
            {/* Venmo only exists in the US. */}
            {night.currency === "USD" && (
              <a
                href={`https://venmo.com/?txn=pay&amount=${toInput(paying.amount)}&note=PokerNight`}
                target="_blank"
                rel="noopener noreferrer"
                className={`${SECONDARY} flex-1`}
              >
                Venmo
              </a>
            )}
            <a
              href="https://www.paypal.com/myaccount/transfer/homepage/pay"
              target="_blank"
              rel="noopener noreferrer"
              className={`${SECONDARY} flex-1`}
            >
              PayPal
            </a>
          </div>
          {error && (
            <div className="mb-3">
              <ErrorNote>{error}</ErrorNote>
            </div>
          )}
          <button
            type="button"
            disabled={busy}
            onClick={() => mark(paying, "paid")}
            className={`${PRIMARY} w-full`}
          >
            I&apos;ve paid
          </button>
        </Sheet>
      )}
    </section>
  );
}

/** The results and the payments as a message, for the group chat everybody is in anyway. */
function Send({ summary, path }: { summary: string; path: string }) {
  return (
    <div className="mt-3 flex flex-wrap gap-2">
      <a
        href={whatsappUrl(`${summary}\n\n${new URL(path, window.location.origin)}`)}
        target="_blank"
        rel="noopener noreferrer"
        className={`${PRIMARY} flex-auto whitespace-nowrap`}
      >
        Send on WhatsApp
      </a>
      <ShareButton text={summary} path={path} label="Share" className={`${SECONDARY} flex-auto`} />
    </div>
  );
}
