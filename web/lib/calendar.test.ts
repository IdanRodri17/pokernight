import { expect, it } from "vitest";

import { googleCalendarUrl, icsFile } from "./calendar";
import type { GameNight } from "./game-nights";

const PAGE = "https://pokernight.example/app/groups/g1";
const NIGHT: GameNight = {
  id: "n1",
  group_id: "g1",
  group_name: "Thursday Night",
  starts_at: "2027-01-07T20:30:00+02:00",
  location: "Dana's place; 3rd floor, left",
  notes: "Bring chips\nand 100 in cash",
  can_edit: true,
  players: [],
};

it("writes a calendar file with escaped text and UTC times", () => {
  const file = icsFile(NIGHT, PAGE, new Date("2027-01-01T09:00:00Z"));
  const lines = file.replaceAll("\r\n ", "").split("\r\n");
  expect(lines).toContain("DTSTART:20270107T183000Z");
  expect(lines).toContain("DTEND:20270107T233000Z");
  expect(lines).toContain("DTSTAMP:20270101T090000Z");
  expect(lines).toContain("SUMMARY:Poker: Thursday Night");
  expect(lines).toContain("LOCATION:Dana's place\\; 3rd floor\\, left");
  expect(lines).toContain(`DESCRIPTION:Bring chips\\nand 100 in cash\\n\\n${PAGE}`);
  expect(lines.at(-2)).toBe("END:VCALENDAR");
});

it("keeps every line within 75 bytes without cutting a letter in half", () => {
  const notes = "להביא צ'יפים ומצב רוח טוב ".repeat(8);
  const file = icsFile({ ...NIGHT, notes }, PAGE);
  for (const line of file.split("\r\n")) {
    expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
  }
  expect(file.replaceAll("\r\n ", "")).toContain(notes);
});

it("fills in Google Calendar", () => {
  const query = new URL(googleCalendarUrl(NIGHT, PAGE)).searchParams;
  expect(query.get("text")).toBe("Poker: Thursday Night");
  expect(query.get("dates")).toBe("20270107T183000Z/20270107T233000Z");
  expect(query.get("location")).toBe(NIGHT.location);
  expect(query.get("details")).toContain(PAGE);
});
