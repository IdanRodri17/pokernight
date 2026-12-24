import { expect, test } from "@playwright/test";

import { createGroup, deal, signUp, startNight } from "./helpers";

// Phones at a poker table lose their connection, and sessions run out between
// one weekly game and the next. The app has to say so instead of loading forever.

test("a session the API no longer accepts goes back to the login page", async ({ page }) => {
  await signUp(page, "Idan");
  await page.route("**/auth/me", (route) =>
    route.fulfill({
      status: 401,
      headers: { "access-control-allow-origin": "*" },
      json: { detail: "Invalid or expired token" },
    }),
  );
  await page.goto("/app/me/settings");
  await expect(page).toHaveURL(/\/login\?callbackUrl=%2Fapp%2Fme%2Fsettings$/);

  // It really is over: the app asks for a login instead of showing an empty screen.
  await page.goto("/app");
  await expect(page).toHaveURL(/\/login/);
});

// Auth.js used to renew the login on every response, so tapping "Sign out" while a
// page was still loading signed people straight back in.
test("signing out sticks, even while the page is still loading", async ({ page }) => {
  await signUp(page, "Idan");
  const login = async () =>
    (await page.context().cookies()).find((c) => c.name.includes("session-token"));
  const atSignUp = await login();
  expect(atSignUp).toBeDefined();

  await page.goto("/app/me/settings");
  await page.getByRole("button", { name: "Sign out" }).waitFor();
  expect(await login()).toEqual(atSignUp);

  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/login$/);
  await page.waitForLoadState("networkidle");
  expect(await login()).toBeUndefined();
});

test("an unreachable API shows an error, and trying again recovers", async ({ page }) => {
  await signUp(page, "Idan");
  await createGroup(page, "Thursday Night");
  // Only the data: behind a gateway the page itself has an address like that too.
  await page.route(/\/groups\/[^/]+$/, (route) =>
    route.request().resourceType() === "document" ? route.continue() : route.abort(),
  );
  await page.reload();
  await expect(page.getByText("Couldn't reach the server. Try again.")).toBeVisible();

  await page.unroute(/\/groups\/[^/]+$/);
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByRole("button", { name: "Start a night" })).toBeVisible();
});

test("a buy-in that didn't go through says so and can be sent again", async ({ page }) => {
  await signUp(page, "Idan");
  await createGroup(page, "Thursday Night");
  await startNight(page);
  await page.route("**/buyins", (route) => route.abort());
  await page.getByRole("button", { name: "Other" }).click();
  await page.getByLabel("Other amount").fill("75");
  await page.getByRole("button", { name: "Buy in ₪75" }).click();
  await expect(page.getByText("Couldn't reach the server. Try again.")).toBeVisible();

  await page.unroute("**/buyins");
  await page.getByRole("button", { name: "Buy in ₪75" }).click();
  await expect(page.getByRole("heading", { name: "You're in for ₪75" })).toBeVisible();
});

test("a hand that couldn't be saved is still there to save again", async ({ page }) => {
  await signUp(page, "Idan");
  await page.goto("/app/me/media/log");
  await deal(page, "AH AD AS KD 7H 7C 2S KS KH");
  const notes = page.getByLabel("How did it go?");
  await notes.fill("Kings ran into aces");

  await page.route("**/me/hands", (route) => route.abort());
  await page.getByRole("button", { name: "Save this hand" }).click();
  await expect(page.getByText("Couldn't reach the server. Try again.")).toBeVisible();
  await expect(notes).toHaveValue("Kings ran into aces");

  await page.unroute("**/me/hands");
  await page.getByRole("button", { name: "Save this hand" }).click();
  await expect(page).toHaveURL(/\/app\/hands\//);
  await expect(page.getByText("Kings ran into aces")).toBeVisible();
});

test("logging in blames the password only when the password is wrong", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Email").fill("nobody@example.com");
  await page.getByLabel("Password").fill("not-the-password");
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page.getByText("Invalid email or password")).toBeVisible();

  // What Auth.js answers when it could not reach the API.
  await page.route("**/api/auth/callback/credentials*", (route) =>
    route.fulfill({
      status: 500,
      json: { url: new URL("/api/auth/error?error=Configuration", page.url()).href },
    }),
  );
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page.getByText("Couldn't reach the server. Try again.")).toBeVisible();
});

test("logging in returns to the page that asked for it, and only on this site", async ({ page }) => {
  await signUp(page, "Idan");
  const { user } = await (await page.request.get("/api/auth/session")).json();
  const signOut = async () => {
    await page.goto("about:blank"); // an open page would renew its cookie
    await page.context().clearCookies();
  };
  const logIn = async () => {
    await page.getByLabel("Email").fill(user.email);
    await page.getByLabel("Password").fill("correct-horse-battery");
    await page.getByRole("button", { name: "Log in" }).click();
  };
  await signOut();
  await page.goto("/app/bankroll");
  await expect(page).toHaveURL(/\/login\?callbackUrl=/);
  await logIn();
  await expect(page).toHaveURL(/\/app\/bankroll$/);

  await signOut();
  await page.goto("/login?callbackUrl=https://evil.example/app");
  await logIn();
  await expect(page).toHaveURL(/localhost.*\/app$/);
});

test("a wrong address leads back home", async ({ page }) => {
  await page.goto("/no-such-page");
  await expect(page.getByText("This page doesn't exist")).toBeVisible();
  await page.getByRole("link", { name: "Go to PokerNight" }).click();
  await expect(page).toHaveURL(/localhost:\d+\/$/);
});
