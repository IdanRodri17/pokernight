import { afterEach, expect, it, vi } from "vitest";

import { localDate } from "./dates";

afterEach(() => vi.unstubAllEnvs());

it.each([
  ["America/New_York", "2026-12-23"], // 20:30 in the evening
  ["Asia/Jerusalem", "2026-12-24"], // 03:30 at night
  ["Europe/London", "2026-12-24"],
])("gives the player's own date in %s", (zone, date) => {
  vi.stubEnv("TZ", zone);
  expect(localDate(new Date("2026-12-24T01:30:00Z"))).toBe(date);
});
