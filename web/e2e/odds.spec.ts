import { expect, type Page, test } from "@playwright/test";

import { callApi, deal, signUp } from "./helpers";

const chance = (page: Page, name: string, value: string | RegExp) =>
  expect(page.getByRole("meter", { name: `${name}'s chance to win` })).toHaveAttribute(
    "aria-valuetext",
    value,
  );

test("work out the odds and the price of a call", async ({ page }) => {
  await signUp(page, "Idan");
  await page.getByRole("link", { name: "Hands", exact: true }).click();
  await page.getByRole("link", { name: "See who's ahead" }).click();

  // My hand against any cards, then with a flop.
  await deal(page, "AH KH");
  await chance(page, "Idan", /^6\d%$/);
  await deal(page, "2H 7H 9C");
  await chance(page, "Idan", /^7\d%$/);

  // They show their cards.
  await page.getByRole("button", { name: "Player 2, card 1: empty" }).click();
  await deal(page, "QS QD");
  await chance(page, "Idan", "54%");
  await chance(page, "Player 2", "46%");
  await expect(page.getByText("High Card, 15 outs")).toBeVisible();

  await page.getByRole("button", { name: "Done" }).click();
  await expect(page.getByRole("heading", { name: "You're 54% to win" })).toBeVisible();
  await expect(page.getByText(/every way the board can end, all 990/)).toBeVisible();
  await page.getByLabel("In the pot").fill("150");
  await page.getByLabel("Your call").fill("50");
  await expect(page.getByText("so you need to win 25% of the time")).toBeVisible();
  await expect(page.getByText("calling wins money in the long run")).toBeVisible();

  // The turn misses, the river doesn't.
  await page.getByRole("button", { name: "Board, card 4: empty" }).click();
  await deal(page, "3S");
  await chance(page, "Idan", "34%");
  await deal(page, "5H");
  await expect(page.getByRole("heading", { name: "You win" })).toBeVisible();
  await chance(page, "Player 2", "0%");
});

test("more players, another game, and starting over", async ({ page }) => {
  await signUp(page, "Dana");
  await page.goto("/app/odds");
  await deal(page, "AS AD");
  await chance(page, "Dana", /^8\d%$/);
  await page.getByRole("button", { name: "Add a player" }).click();
  await chance(page, "Dana", /^7\d%$/);
  await page.getByRole("button", { name: /^Player 2/ }).first().click();
  await page.getByRole("button", { name: "Take them out of this hand" }).click();
  await chance(page, "Dana", /^8\d%$/);

  // Two aces are worth less in Omaha.
  await page.getByLabel("Game").selectOption("Omaha");
  await deal(page, "7C 2H");
  await chance(page, "Dana", /^[56]\d%$/);

  await page.getByRole("button", { name: "Done" }).click();
  await page.getByRole("button", { name: "Start over" }).click();
  await expect(page.getByRole("button", { name: "Dana, card 1: empty" })).toBeVisible();
  await chance(page, "Dana", "Not known yet");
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
  await expect(page.getByText("That was Idan's chance on the turn. Not this time.")).toBeVisible();
  await expect(page.getByRole("row", { name: "Idan 92% 95% Lost" })).toBeVisible();
  await expect(page.getByRole("row", { name: "Dana 8% 5% Won" })).toBeVisible();
});
