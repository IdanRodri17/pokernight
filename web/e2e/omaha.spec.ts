import { expect, test } from "@playwright/test";

import { createGroup, deal, signUp, startNight } from "./helpers";

test("log an Omaha hand, and say which game it was", async ({ page }) => {
  // A slow connection: saving waits for the winner, and never stores the previous one.
  await page.route("**/hands/evaluate", async (route) => {
    await new Promise((done) => setTimeout(done, 700));
    await route.continue();
  });
  await signUp(page, "Idan");
  await createGroup(page, "Thursday Night");
  await startNight(page);
  await page.getByRole("button", { name: /^Buy in ₪/ }).click();
  await expect(page.getByRole("heading", { name: /^You're in for/ })).toBeVisible();
  await page.getByRole("link", { name: "Log a hand" }).click();

  // I forget to say that we play Omaha, so with one ace of hearts I have a flush.
  await deal(page, "AH QS 2H 7H 9H KH 8S 3H 4H");
  const winner = page.getByRole("main").getByRole("button", { pressed: true });
  await expect(winner).toHaveText(/Idan/);

  // In Omaha it takes two hearts. The cards we have stay, and the deck asks for the rest.
  await page.getByLabel("Game").selectOption("Omaha");
  await expect(page.getByText("Idan, card 3 of 4")).toBeVisible();
  await deal(page, "JD 4C 5C 5D");
  await expect(winner).toHaveText(/Player 2/);
  await expect(page.getByText("Now it's Player 2, not Idan.")).toBeVisible();

  await page.getByRole("button", { name: "Save this hand" }).click();
  await expect(page.getByRole("heading", { name: "Player 2 won" })).toBeVisible();
  await expect(page.getByText(/^Omaha · Thursday Night · /)).toBeVisible();
  await page.getByRole("link", { name: "Back to the table" }).click();
  await expect(page.getByRole("link", { name: /Player 2 won · Omaha/ })).toBeVisible();

  // Changing it later starts from the same game and the same cards.
  await page.getByRole("link", { name: /Player 2 won · Omaha/ }).click();
  await page.getByRole("link", { name: "Change this hand" }).click();
  await expect(page.getByLabel("Game")).toHaveValue("omaha");
  await expect(page.getByRole("button", { name: "Idan, card 4: 4 of clubs" })).toBeVisible();
});

test("anybody can settle an Omaha hand, without an account", async ({ page }) => {
  await page.goto("/winner");
  await page.getByLabel("Game").selectOption("6-card Omaha");
  // The photo reader only knows Hold'em.
  await expect(page.getByLabel("Use a photo")).toBeHidden();

  // Four aces in the hand are only a pair: exactly two of them count.
  await deal(page, "AS AH AD AC 2C 3D KS 9H 9D 7C 4S KH KD QS JS 10S 5D");
  await expect(page.getByRole("heading", { name: "Player 2 wins" })).toBeVisible();
  await expect(page.getByRole("main").getByText("Full House")).toBeVisible();
});
