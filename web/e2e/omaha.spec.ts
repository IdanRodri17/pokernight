import { expect, type Page, test } from "@playwright/test";

import { signUp } from "./helpers";

async function deal(page: Page, cards: string) {
  for (const card of cards.split(" ")) {
    await page.getByRole("group", { name: "Pick a card" }).getByRole("button", { name: card, exact: true }).click();
  }
}

test("log an Omaha hand by tapping the cards", async ({ page }) => {
  // A slow connection: saving must wait for the winner, not store the previous one.
  await page.route("**/hands/evaluate", async (route) => {
    await new Promise((done) => setTimeout(done, 700));
    await route.continue();
  });
  await signUp(page, "Idan");
  await page.goto("/app/me/media/log");
  await page.getByRole("radio", { name: "Omaha", exact: true }).click();
  await page.getByRole("button", { name: "Enter the cards yourself" }).click();

  // Player 1 has the bare ace of hearts, which is no flush in Omaha.
  await deal(page, "AH QS JD 4C");
  await deal(page, "2H 7H 9H KH 8S");
  await expect(page.getByRole("button", { name: "AH", exact: true })).toBeDisabled();
  await deal(page, "3H 4H 5C 5D");
  await page.getByRole("button", { name: "✓ Done" }).click();
  await expect(page.getByText("🏆 Player 2 wins")).toBeVisible();

  // Correcting the game re-decides the winner on its own.
  await page.getByRole("button", { name: "✏️ Fix cards" }).click();
  await page.getByRole("radio", { name: "Hold'em" }).click();
  await page.getByRole("button", { name: "✓ Done" }).click();
  await expect(page.getByText(/That fix changed the winner — Player 1 now wins/)).toBeVisible();
  await page.getByRole("button", { name: "✏️ Fix cards" }).click();
  await page.getByRole("radio", { name: "Omaha", exact: true }).click();
  await deal(page, "JD 4C");
  await page.getByRole("button", { name: "Player 2, card 3: empty" }).click();
  await deal(page, "5C 5D");
  await page.getByRole("button", { name: "✓ Done" }).click();

  await page.getByRole("button", { name: "Save hand" }).click();
  await expect(page.getByRole("heading", { name: "Omaha hand" })).toBeVisible();
  await expect(page.getByText("Player 2 wins")).toBeVisible();
});

test("three players in one Hold'em showdown", async ({ page }) => {
  await signUp(page, "Dana");
  await page.goto("/app/me/media/log");
  await page.getByRole("button", { name: "Enter the cards yourself" }).click();
  await deal(page, "AS AD KS 7S 9D 3C 4S QH QD");
  await page.getByRole("button", { name: "+ player" }).click();
  await deal(page, "KH KD");
  await page.getByRole("button", { name: "✓ Done" }).click();
  await expect(page.getByText("🏆 Player 3 wins")).toBeVisible();
  await expect(page.getByText("Three of a Kind").first()).toBeVisible();
});
