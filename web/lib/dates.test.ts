import { afterEach, describe, expect, it, vi } from "vitest";

import { countdown, formatMoment, localDate, localInput } from "./dates";

afterEach(() => vi.unstubAllEnvs());

it.each([
  ["America/New_York", "2026-12-23"], // 20:30 in the evening
  ["Asia/Jerusalem", "2026-12-24"], // 03:30 at night
  ["Europe/London", "2026-12-24"],
])("gives the player's own date in %s", (zone, date) => {
  vi.stubEnv("TZ", zone);
  expect(localDate(new Date("2026-12-24T01:30:00Z"))).toBe(date);
});

it("fills a time field with the player's own time, and reads it back", () => {
  vi.stubEnv("TZ", "Asia/Jerusalem");
  const at = new Date("2027-07-08T17:30:00Z"); // summer time, UTC+3
  expect(localInput(at)).toBe("2027-07-08T20:30");
  expect(new Date(localInput(at))).toEqual(at);
});

it("writes a moment in English, in local time", () => {
  vi.stubEnv("TZ", "Asia/Jerusalem");
  expect(formatMoment(new Date("2027-01-07T18:30:00Z"))).toMatch(
    /^Thursday, January 7 at (20:30|8:30\sPM)$/,
  );
});

describe("countdown", () => {
  const now = new Date("2027-01-07T08:00:00Z"); // 10:00 on Thursday
  it.each([
    ["2027-01-07T12:00:00Z", "Today"],
    ["2027-01-07T18:30:00Z", "Tonight"],
    ["2027-01-07T22:30:00Z", "Tomorrow"], // half past midnight
    ["2027-01-08T18:30:00Z", "Tomorrow"],
    ["2027-01-14T18:30:00Z", "In 7 days"],
    ["2027-01-07T07:59:00Z", "Now"],
  ])("%s is %s", (at, expected) => {
    vi.stubEnv("TZ", "Asia/Jerusalem");
    expect(countdown(new Date(at), now)).toBe(expected);
  });
});
