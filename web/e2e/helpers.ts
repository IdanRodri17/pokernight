import { expect, type Page } from "@playwright/test";

import { cardName } from "../lib/cards";

/** Sign up a brand-new user through the real form and land on the app home. */
export async function signUp(page: Page, name: string) {
  const unique = `${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
  await page.goto("/signup");
  await page.getByLabel("Your name").fill(name);
  await page.getByLabel("Email").fill(`${name.toLowerCase()}-${unique}@example.com`);
  await page.getByLabel("Password").fill("correct-horse-battery");
  await page.getByRole("button", { name: "Sign up" }).click();
  // Passwords are slow to hash on purpose, and a server that just started is slower still.
  await expect(page).toHaveURL(/\/app$/, { timeout: 15_000 });
}

/** Start a table from the app home, which opens it. */
export async function createGroup(page: Page, name: string) {
  await page.getByRole("button", { name: "Start a table" }).click();
  await page.getByLabel("Name").fill(name);
  await page.getByRole("button", { name: "Start the table" }).click();
  await expect(page.getByRole("heading", { name, exact: true })).toBeVisible();
}

const API_URL =
  process.env.E2E_API_URL ?? process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

/** Call the API as the signed-in user, to prepare data the test isn't about. */
export async function callApi<T>(
  page: Page,
  method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE",
  path: string,
  data?: unknown,
): Promise<T> {
  const session = await (await page.request.get("/api/auth/session")).json();
  const res = await page.request.fetch(API_URL + path, {
    method,
    data,
    headers: { Authorization: `Bearer ${session.accessToken}` },
  });
  expect(res.ok(), `${method} ${path} answered ${res.status()}`).toBeTruthy();
  return res.status() === 204 ? (undefined as T) : res.json();
}

/** Start a night from the page of its table. */
export async function startNight(page: Page) {
  await page.getByRole("button", { name: "Start a night" }).click();
  await expect(page).toHaveURL(/\/app\/sessions\//);
}

/** As host, seat a new guest and enter their whole night. */
export async function playGuest(page: Page, name: string, buyIn: string, cashOut: string) {
  await page.getByRole("button", { name: "Add a player" }).click();
  await page.getByLabel("A new guest").fill(name);
  await page.getByRole("button", { name: "Add", exact: true }).click();

  const sheet = page.getByRole("dialog", { name });
  await sheet.getByRole("button", { name: "Other" }).click();
  await sheet.getByLabel("Other amount").fill(buyIn);
  await sheet.getByRole("button", { name: /^Buy in/ }).click();
  await sheet.getByLabel("What are their chips worth?").fill(cashOut);
  await sheet.getByRole("button", { name: /^Cash out/ }).click();
  await expect(sheet).toBeHidden();
}

/** Tap cards from the deck, e.g. "AS KD 10C". */
export async function deal(page: Page, cards: string) {
  const deck = page.getByRole("group", { name: "Pick a card" });
  for (const card of cards.split(" ")) {
    await deck.getByRole("button", { name: cardName(card), exact: true }).click();
  }
}
