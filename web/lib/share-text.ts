import { weekday } from "@/lib/day";
import { formatMinor, netLabel } from "@/lib/money";

type Payment = { from_name: string; to_name: string; amount: number; status: string };
type Cost = { description: string; amount: number; paid_by: { display_name: string } };
type Night = {
  type: string;
  title: string | null;
  group_name: string;
  played_on: string;
  currency: string;
  players: { display_name: string; net: number | null }[];
};

/**
 * Hebrew and Arabic names turn a line around: "דניאל pays Omer" can show up with Omer
 * paying. An invisible left-to-right mark at the start of each line and after each name
 * keeps payer, payee and amount in order in any chat app.
 */
const LTR = "\u200e";
const line = (text: string) => LTR + text;
const name = (text: string) => text + LTR;

/** The night as a chat message: results, what else it cost, and who pays whom. */
export function nightSummary(night: Night, payments: Payment[], costs: Cost[] = []): string {
  const results = night.players
    .filter((p) => p.net !== null)
    .sort((a, b) => b.net! - a.net!)
    .map((p) => line(`${name(p.display_name)} ${netLabel(p.net!, night.currency)}`));
  const shared = costs.map((c) =>
    line(
      `${name(c.description)} ${formatMinor(c.amount, night.currency)}, ` +
        `paid by ${name(c.paid_by.display_name)}`,
    ),
  );
  const owed = payments.map((p) =>
    line(
      `${name(p.from_name)} pays ${name(p.to_name)} ${formatMinor(p.amount, night.currency)}` +
        (p.status === "paid" ? " ✓ paid" : ""),
    ),
  );
  return [
    line(`🃏 ${name(night.title || night.group_name)}, ${weekday(night.played_on)}`),
    "",
    line(night.type === "tournament" ? "Tournament results" : "Poker results"),
    ...results,
    ...(shared.length ? ["", line("Shared costs"), ...shared] : []),
    ...(owed.length
      ? ["", line(shared.length ? "Who pays whom, costs included" : "Who pays whom"), ...owed]
      : []),
  ].join("\n");
}

/** A friendly nudge about one payment, from whoever is owed or from the host. */
export function reminder(night: Night, payment: Payment, owedToMe: boolean): string {
  const amount = formatMinor(payment.amount, night.currency);
  const owes = owedToMe
    ? `you owe me ${amount}`
    : `you owe ${name(payment.to_name)} ${amount}`;
  return line(
    `Hi ${name(payment.from_name)}, ${owes} from poker on ${weekday(night.played_on)} 🙂`,
  );
}

/** Opens WhatsApp with the message written and lets you pick the chat.
 *  Format: https://faq.whatsapp.com/5913398998672934 */
export const whatsappUrl = (text: string) => `https://wa.me/?text=${encodeURIComponent(text)}`;
