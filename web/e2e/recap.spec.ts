import { expect, test } from "@playwright/test";

import { callApi, signUp } from "./helpers";

// In January the page opens on the year that just ended.
const now = new Date();
const YEAR = now.getMonth() === 0 ? now.getFullYear() - 1 : now.getFullYear();

test("look back at a year and share it", async ({ page }) => {
  await signUp(page, "Idan");
  for (const [played_on, net] of [
    [`${YEAR}-01-08`, 12000],
    [`${YEAR}-01-22`, 8000],
    [`${YEAR - 1}-06-10`, -3000],
  ]) {
    await callApi(page, "POST", "/me/entries", { played_on, net, location: "Casino" });
  }

  await page.getByRole("link", { name: "Money" }).click();
  await page.getByRole("link", { name: `Your ${YEAR} in poker` }).click();
  await expect(page.getByRole("heading", { name: `Your ${YEAR} in poker` })).toBeVisible();
  await expect(page.getByText("2 of 2 games won")).toBeVisible();
  await expect(page.getByText("2 wins in a row")).toBeVisible();

  // It opens on the best month; the others are a tap away.
  await expect(page.getByRole("button", { name: "January: 2 games, +₪200" })).toBeVisible();
  await expect(page.getByRole("button", { pressed: true })).toHaveText("J");
  await page.getByRole("button", { name: "March: No games" }).click();
  await expect(page.getByText("No games", { exact: true })).toBeVisible();

  // The picture keeps the money to itself unless you ask for it.
  await page.getByRole("button", { name: "Share your year" }).click();
  const picture = page.getByRole("img", { name: "as a picture" });
  await expect(picture).toBeVisible();
  const withoutAmounts = await picture.getAttribute("src");
  await page.getByRole("switch", { name: "Show how much" }).check();
  await expect(picture).not.toHaveAttribute("src", withoutAmounts!);
  const download = page.waitForEvent("download");
  await page.getByRole("link", { name: "Save" }).click();
  expect((await download).suggestedFilename()).toBe(`my-poker-${YEAR}.png`);

  await page.getByRole("link", { name: `${YEAR - 1}` }).click();
  await expect(page.getByRole("heading", { name: `Your ${YEAR - 1} in poker` })).toBeVisible();
  await expect(page.getByText("−₪30").first()).toBeVisible();
  await expect(page.getByRole("button", { name: "Share your year" })).toBeVisible();
});

test("around New Year the home screen offers it", async ({ page }) => {
  await signUp(page, "Dana");
  await callApi(page, "POST", "/me/entries", {
    played_on: `${YEAR}-03-05`,
    net: -500,
    location: "Casino",
  });

  await page.clock.setFixedTime(new Date(YEAR, 11, 20, 20));
  await page.reload();
  const card = page.getByRole("link", { name: `Your ${YEAR} in poker` });
  await expect(card).toBeVisible();

  await page.clock.setFixedTime(new Date(YEAR, 5, 20, 20));
  await page.reload();
  await expect(page.getByText("Where do you play?")).toBeVisible();
  await expect(card).toBeHidden();
});

test("a new player is told how to fill the year", async ({ page }) => {
  await signUp(page, "Noa");
  await page.goto("/app/recap");
  await expect(page.getByText(`No games in ${YEAR}`)).toBeVisible();
});
