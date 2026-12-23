import { expect, it } from "vitest";

import { pageAfterLogin, withCallback } from "./after-login";

const SITE = "https://pokernight.example";

it("returns to a page of this site, given as a path or a full address", () => {
  expect(pageAfterLogin("/join/ABC123", SITE)).toBe("/join/ABC123");
  expect(pageAfterLogin(`${SITE}/app/bankroll?range=year#top`, SITE)).toBe(
    "/app/bankroll?range=year#top",
  );
});

it("never leaves this site", () => {
  for (const target of [
    "https://evil.example/app",
    "//evil.example",
    "/\\evil.example",
    "/.//evil.example",
    "javascript:alert(1)",
    "https://pokernight.example.evil.example",
    "http://[",
  ]) {
    expect(pageAfterLogin(target, SITE), target).toBe("/app");
  }
});

it("goes home when nothing was asked for", () => {
  expect(pageAfterLogin(undefined, SITE)).toBe("/app");
  expect(pageAfterLogin(["/a", "/b"], SITE)).toBe("/app");
});

it("carries the destination between login and sign-up", () => {
  expect(withCallback("/signup", "/join/ABC123")).toBe("/signup?callbackUrl=%2Fjoin%2FABC123");
  expect(withCallback("/signup", undefined)).toBe("/signup");
});
