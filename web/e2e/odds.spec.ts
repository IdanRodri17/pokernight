import { expect, type Page, test } from "@playwright/test";

import { callApi, signUp } from "./helpers";

/** Tap the cards on the 52-card keyboard, in order. */
async function deal(page: Page, cards: string) {
  const keyboard = page.getByRole("group", { name: "Pick a card" });
  for (const card of cards.split(" ")) {
    await keyboard.getByRole("button", { name: card, exact: true }).click();
  }
}

test("work out the odds and the price of a call", async ({ page }) => {
  await signUp(page, "Idan");
  await page.getByRole("link", { name: /Odds calculator/ }).click();

  // My hand against unknown cards.
  await deal(page, "AH KH");
  await expect(page.getByLabel(/^You: 6\d% chance$/)).toBeVisible();
  await expect(page.getByText(/Estimated from 30,000 random deals/)).toBeVisible();

  // Then the flop, and their hand.
  await page.getByRole("button", { name: "Board, card 1: empty" }).click();
  await deal(page, "2H 7H 9C");
  await page.getByRole("button", { name: "Opponent, card 1: empty" }).click();
  await deal(page, "QS QD");
  await expect(page.getByLabel("You: 54% chance")).toBeVisible();
  await expect(page.getByLabel("Opponent: 46% chance")).toBeVisible();
  await expect(page.getByText("High Card · 15 outs")).toBeVisible();
  await expect(page.getByText("Exact: all 990 run-outs.")).toBeVisible();

  await page.getByLabel("Pot, with their bet").fill("150");
  await page.getByLabel("Your call").fill("50");
  await expect(page.getByText("you need to win 25% of the time")).toBeVisible();
  await expect(page.getByText("calling wins chips in the long run")).toBeVisible();

  // A finished board leaves no doubt.
  await page.getByRole("button", { name: "Board, card 4: empty" }).click();
  await deal(page, "3S");
  await expect(page.getByLabel("You: 34% chance")).toBeVisible();
  await page.getByRole("button", { name: "Board, card 5: empty" }).click();
  await deal(page, "5H");
  await expect(page.getByLabel("You: 100% chance")).toBeVisible();
});

test("a hand lost from far ahead shows the bad beat", async ({ page }) => {
  await signUp(page, "Idan");
  const hand = await callApi<{ id: string }>(page, "POST", "/me/hands", {
    board: ["2H", "7H", "9C", "3S", "QC"],
    winning_hand: "Three of a Kind",
    players: [
      { name: "Idan", hole_cards: ["AS", "AD"], won: false, hand_description: "Pair" },
      { name: "Dana", hole_cards: ["QS", "QD"], won: true, hand_description: "Three of a Kind" },
    ],
  });
  await page.goto(`/app/hands/${hand.id}`);
  await expect(page.getByText("Idan's chance of winning on the turn. Not this time.")).toBeVisible();
  await expect(page.getByRole("row", { name: "Idan 92% 95% Lost" })).toBeVisible();
  await expect(page.getByRole("row", { name: "Dana 8% 5% Won" })).toBeVisible();
});
