import { afterEach, expect, it, vi } from "vitest";

import { dayName, playedFor, shortDay, weekday } from "@/lib/day";

afterEach(() => vi.unstubAllEnvs());

const now = new Date("2026-12-24T19:00:00Z");

it.each(["America/Los_Angeles", "Asia/Jerusalem", "Pacific/Auckland"])(
  "keeps the day it was played, also in %s",
  (zone) => {
    vi.stubEnv("TZ", zone);
    expect(dayName("2026-12-24", now)).toBe("December 24");
    expect(shortDay("2026-12-24", now)).toBe("Thu, Dec 24");
    expect(weekday("2026-12-24")).toBe("Thursday, December 24");
  },
);

it("names the year only when it is another one", () => {
  expect(dayName("2025-12-24", now)).toBe("December 24, 2025");
  expect(shortDay("2025-12-24", now)).toBe("Dec 24, 2025");
});

it.each([
  ["2026-12-24T18:59:40Z", null],
  ["2026-12-24T18:15:00Z", "45 min"],
  ["2026-12-24T16:26:00Z", "2 h 34 min"],
  ["2026-12-20T16:26:00Z", null], // somebody forgot to close it
])("a night that began at %s has been going for %s", (since, expected) => {
  expect(playedFor(since, now)).toBe(expected);
});
