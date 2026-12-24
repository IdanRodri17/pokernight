import { expect, test } from "@playwright/test";

import { createGroup, deal, signUp, startNight } from "./helpers";

test("log a hand by tapping the cards, and the app says who won", async ({ page }) => {
  await signUp(page, "Idan");
  await createGroup(page, "Thursday Night");
  await startNight(page);
  await page.getByRole("button", { name: /^Buy in ₪/ }).click();
  await expect(page.getByRole("heading", { name: /^You're in for/ })).toBeVisible();
  await page.getByRole("link", { name: "Log a hand" }).click();

  // My cards, the board, and then the other player's.
  await deal(page, "KS KH AS KD 7H 7C 2S AH AD");
  const winner = page.getByRole("main").getByRole("button", { pressed: true });
  await expect(winner).toHaveText(/Player 2/);

  // It was Moshe, who has no account.
  await page.getByRole("button", { name: /^Player 2\s*Full House/ }).click();
  await page.getByLabel(/Their name|Somebody else/).fill("Moshe");
  await page.getByRole("button", { name: "OK" }).click();

  // Two more showed. Taking one out moves the other up.
  await page.getByRole("button", { name: "Add a player" }).click();
  await deal(page, "9S 9C");
  await page.getByRole("button", { name: "Add a player" }).click();
  await deal(page, "QS QC");
  const third = page.getByRole("button", { name: /^Player 3\s*Two Pair/ });
  await third.click();
  await page.getByRole("button", { name: "Take them out of this hand" }).click();
  await expect(page.getByRole("button", { name: "Player 3, card 1: Q of spades" })).toBeVisible();
  await expect(page.getByRole("button", { name: /^Player 4/ })).toBeHidden();
  await third.click();
  await page.getByRole("button", { name: "Take them out of this hand" }).click();

  // I had misread one of his aces.
  await page.getByRole("button", { name: "Moshe, card 1: A of hearts" }).click();
  await deal(page, "4H");
  await expect(page.getByText("The new cards change that: Idan, not Moshe.")).toBeVisible();

  await page.getByLabel("How big was the pot?").fill("240");
  await page.getByRole("button", { name: "Bad beat" }).click();
  await page.getByRole("button", { name: "Save this hand" }).click();
  await expect(page.getByRole("heading", { name: "Idan won" })).toBeVisible();
  await expect(page.getByText("₪240 in the pot")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Bad beat" })).toBeVisible();

  // It has a picture for the group chat, and a place among the table's hands.
  await page.getByRole("button", { name: "Share this hand" }).click();
  await expect(page.getByRole("img", { name: "A picture of this hand" })).toBeVisible();
  await page.getByRole("link", { name: "Back to the table" }).click();
  await expect(page.getByRole("link", { name: /Idan/ }).filter({ hasText: "Full House" })).toBeVisible();
});

test("a photo fills in the cards, and says when it isn't sure", async ({ page }) => {
  await signUp(page, "Idan");
  await page.route("**/hands/detect", (route) =>
    route.fulfill({
      headers: { "access-control-allow-origin": "*" },
      json: {
        board: ["AS", "KD", "7H", "7C", "2S"],
        players: [
          { name: "Player 1", hole_cards: ["AH", "AD"], won: true, hand_description: "Full House" },
          { name: "Player 2", hole_cards: ["KS"], won: false, hand_description: null },
        ],
        winning_hand: null,
        tie: false,
        quality: { ok: false, reasons: ["The photo is a little blurry"], cards_detected: 8 },
      },
    }),
  );
  await page.goto("/app/me/media/log");
  await page.getByLabel("Use a photo").setInputFiles({
    name: "table.jpg",
    mimeType: "image/jpeg",
    buffer: Buffer.from("the card reader is not part of this test"),
  });

  // Correcting one card doesn't ask for the one that is missing.
  const doubt = page.getByRole("heading", { name: "This photo was hard to read" });
  await expect(doubt).toBeVisible();
  await page.getByRole("button", { name: "Board, card 2: K of diamonds" }).click();
  await expect(doubt).toBeHidden();
  await deal(page, "KC");
  await expect(doubt).toBeVisible();

  await page.getByRole("button", { name: "Player 2, card 2: empty" }).click();
  await deal(page, "KH");
  const winner = page.getByRole("main").getByRole("button", { pressed: true });
  await expect(winner).toHaveText(/Idan/);
});

test("anybody can find out who won, without an account", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "See who won a hand" }).click();
  await deal(page, "2S 2C 10H JD QC KS AS 7D 7S");
  await expect(page.getByRole("heading", { name: "They split the pot" })).toBeVisible();

  await page.getByRole("button", { name: "Another hand" }).click();
  await deal(page, "AH AD AS KD 7H 7C 2S KS KH");
  await expect(page.getByRole("heading", { name: "Player 1 wins" })).toBeVisible();
  await expect(page.getByRole("main").getByText("Full House")).toBeVisible();
});
