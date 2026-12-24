import { describe, expect, it } from "vitest";

import { nightSummary, reminder, whatsappUrl } from "./share-text";

const NIGHT = {
  type: "cash",
  title: "Last game of the year",
  group_name: "Thursday Night",
  played_on: "2026-12-24",
  currency: "ILS",
  players: [
    { display_name: "Dana", net: -6000 },
    { display_name: "Idan", net: 9000 },
    { display_name: "דניאל", net: -3000 },
    { display_name: "Noa", net: 0 },
    { display_name: "Omer", net: null }, // never cashed out
  ],
};
const PAYMENTS = [
  { from_name: "Dana", to_name: "Idan", amount: 6000, status: "paid" },
  { from_name: "דניאל", to_name: "Idan", amount: 3000, status: "pending" },
];
const visible = (text: string) => text.replaceAll("\u200e", "");

describe("nightSummary", () => {
  it("lists results from best to worst, then who pays whom", () => {
    expect(visible(nightSummary(NIGHT, PAYMENTS))).toBe(
      [
        "🃏 Last game of the year, Thursday, December 24",
        "",
        "Poker results",
        "Idan +₪90",
        "Noa ₪0",
        "דניאל −₪30",
        "Dana −₪60",
        "",
        "Who pays whom",
        "Dana pays Idan ₪60 ✓ paid",
        "דניאל pays Idan ₪30",
      ].join("\n"),
    );
  });

  it("says what else is in the payments", () => {
    const costs = [
      { description: "Pizza", amount: 18000, paid_by: { display_name: "Dana" } },
      { description: "בירות", amount: 4000, paid_by: { display_name: "דניאל" } },
    ];
    const text = nightSummary(NIGHT, PAYMENTS, costs);
    expect(visible(text)).toContain(
      [
        "Shared costs",
        "Pizza ₪180, paid by Dana",
        "בירות ₪40, paid by דניאל",
        "",
        "Who pays whom, costs included",
        "Dana pays Idan",
      ].join("\n"),
    );
    expect(text).toContain("\u200eבירות\u200e ₪40, paid by דניאל\u200e");
  });

  it("calls a tournament a tournament", () => {
    const text = visible(nightSummary({ ...NIGHT, type: "tournament" }, PAYMENTS));
    expect(text).toContain("Tournament results\nIdan +₪90");
  });

  it("keeps every line and every name left to right", () => {
    const lines = nightSummary(NIGHT, PAYMENTS).split("\n").filter(Boolean);
    expect(lines.every((l) => l.startsWith("\u200e"))).toBe(true);
    expect(lines.at(-1)).toBe("\u200eדניאל\u200e pays Idan\u200e ₪30");
  });

  it("manages without a title or payments", () => {
    const text = visible(nightSummary({ ...NIGHT, title: null }, []));
    expect(text).toContain("🃏 Thursday Night, Thursday, December 24");
    expect(text).not.toContain("Who pays whom");
  });
});

it("reminds in the first person only for my own money", () => {
  expect(visible(reminder(NIGHT, PAYMENTS[1], true))).toBe(
    "Hi דניאל, you owe me ₪30 from poker on Thursday, December 24 🙂",
  );
  expect(visible(reminder(NIGHT, PAYMENTS[1], false))).toContain("you owe Idan ₪30 from");
});

it("survives the trip through a WhatsApp link", () => {
  const text = nightSummary({ ...NIGHT, title: "50% & more? #1" }, PAYMENTS);
  const url = new URL(whatsappUrl(text));
  expect(url.origin + url.pathname).toBe("https://wa.me/");
  expect(url.searchParams.get("text")).toBe(text);
});
