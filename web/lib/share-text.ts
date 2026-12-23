import { formatMinor, netLabel } from "./money";

type Payment = { from_name: string; to_name: string; amount: number; status: string };
type Night = {
  title: string | null;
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

const formatDate = (day: string) =>
  new Intl.DateTimeFormat("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    timeZone: "UTC", // a date on its own is the same day everywhere
  }).format(new Date(`${day}T00:00:00Z`));

/** The night as a chat message: results, and who pays whom. */
export function nightSummary(night: Night, payments: Payment[]): string {
  const results = night.players
    .filter((p) => p.net !== null)
    .sort((a, b) => b.net! - a.net!)
    .map((p) => line(`${name(p.display_name)} ${netLabel(p.net!, night.currency)}`));
  const owed = payments.map((p) =>
    line(
      `${name(p.from_name)} pays ${name(p.to_name)} ${formatMinor(p.amount, night.currency)}` +
        (p.status === "paid" ? " ✓ paid" : ""),
    ),
  );
  return [
    line(`🃏 ${name(night.title || "Poker night")}, ${formatDate(night.played_on)}`),
    "",
    line("Poker results"),
    ...results,
    ...(owed.length ? ["", line("Who pays whom"), ...owed] : []),
  ].join("\n");
}

/** A friendly nudge about one payment, from whoever is owed or from the host. */
export function reminder(night: Night, payment: Payment, owedToMe: boolean): string {
  const amount = formatMinor(payment.amount, night.currency);
  const owes = owedToMe
    ? `you owe me ${amount}`
    : `you owe ${name(payment.to_name)} ${amount}`;
  return line(
    `Hi ${name(payment.from_name)}, ${owes} from poker on ${formatDate(night.played_on)} 🙂`,
  );
}

/** Opens WhatsApp with the message written and lets you pick the chat.
 *  Format: https://faq.whatsapp.com/5913398998672934 */
export const whatsappUrl = (text: string) => `https://wa.me/?text=${encodeURIComponent(text)}`;
