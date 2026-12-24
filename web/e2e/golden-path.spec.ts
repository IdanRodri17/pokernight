import { expect, test } from "@playwright/test";

import { createGroup, playGuest, signUp, startNight } from "./helpers";

test("a signed-out visitor is sent to the login page", async ({ page }) => {
  await page.goto("/app");
  await expect(page).toHaveURL(/\/login/);
});

// The one flow the product cannot break: run a night and settle it.
test("run a night from sign-up to settle-up", async ({ page }) => {
  await signUp(page, "Idan");
  await createGroup(page, "Thursday Night");
  await startNight(page);

  // I put in 50 and leave with 80.
  await page.getByRole("button", { name: "Other" }).click();
  await page.getByLabel("Other amount").fill("50");
  await page.getByRole("button", { name: "Buy in ₪50" }).click();
  await page.getByRole("button", { name: "Cash out" }).click();
  await page.getByLabel("What are your chips worth?").fill("80");
  await page.getByRole("button", { name: "Cash out ₪80" }).click();
  await expect(page.getByRole("heading", { name: "Your night: +₪30" })).toBeVisible();

  // That can't be all: somebody else must have lost it.
  await page.getByRole("button", { name: "Close the night" }).click();
  await expect(page.getByText("₪30 more was cashed out than bought in.")).toBeVisible();
  await page.getByRole("button", { name: "Close", exact: true }).click();
  await playGuest(page, "Dana", "50", "20");
  await expect(page.getByRole("heading", { name: "The money adds up" })).toBeVisible();

  await page.getByRole("button", { name: "Close the night" }).click();
  await expect(page.getByText("You take the night")).toBeVisible();
  await expect(page.getByRole("heading", { name: "One payment left" })).toBeVisible();
  const payment = page.getByRole("listitem").filter({ hasText: "Dana pays you" });
  await expect(payment).toContainText("₪30");
  await payment.getByRole("button", { name: "Mark paid" }).click();
  await expect(page.getByRole("heading", { name: "Everyone is paid" })).toBeVisible();

  // The result reaches the standings.
  await page.getByRole("link", { name: "Back to the table" }).click();
  await page.getByRole("button", { name: "Standings" }).click();
  const standings = page.getByRole("main").getByRole("listitem");
  await expect(standings.filter({ hasText: "You" })).toContainText("+₪30");
});

// Right-to-left names once swapped places on screen, telling the wrong player to pay.
// Compare positions, because the text itself was always correct.
test("with Hebrew names it still says who pays whom", async ({ page }) => {
  await signUp(page, "Moshe");
  await createGroup(page, "Hebrew Night");
  await startNight(page);
  await playGuest(page, "דנה", "50", "20");
  await playGuest(page, "יוסי", "50", "80");
  await page.getByRole("button", { name: "Close the night" }).click();

  const payment = page.getByRole("listitem").filter({ hasText: "₪30" }).filter({ hasText: "pays" });
  const payer = await payment.getByText("דנה").boundingBox();
  const payee = await payment.getByText("יוסי").boundingBox();
  expect(payer!.x).toBeLessThan(payee!.x);
});
