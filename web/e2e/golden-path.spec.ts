import { expect, test } from "@playwright/test";

import { createGroup, signUp } from "./helpers";

test("a signed-out visitor is sent to the login page", async ({ page }) => {
  await page.goto("/app");
  await expect(page).toHaveURL(/\/login/);
});

// The one flow the product cannot break: run a night and settle it.
test("run a night from sign-up to settle-up", async ({ page }) => {
  await signUp(page, "Idan");
  await createGroup(page, "Thursday Night");

  await page.getByPlaceholder("Add a guest player (name only)").fill("Dana");
  await page.getByRole("button", { name: "+ Guest" }).click();
  await expect(page.getByRole("heading", { name: "Members (2)" })).toBeVisible();

  await page.getByRole("button", { name: "+ New session" }).click();
  await expect(page).toHaveURL(/\/app\/sessions\//);

  // I put in 50 and leave with 80.
  await page.getByPlaceholder("Buy-in amount").fill("50");
  await page.getByRole("button", { name: "Buy in" }).click();
  await page.getByPlaceholder("Cash-out amount").fill("80");
  await page.getByRole("button", { name: "Set cash-out" }).click();
  await expect(page.getByText("Cash-outs are ₪30.00 over buy-ins")).toBeVisible();

  // As host, I report Dana's 50 in and 20 out.
  await page.getByRole("combobox").selectOption({ label: "Dana (guest)" });
  await page.getByPlaceholder("Buy-in amount").fill("50");
  await page.getByRole("button", { name: "Buy in" }).click();
  await page.getByPlaceholder("Cash-out amount").fill("20");
  await page.getByRole("button", { name: "Set cash-out" }).click();
  await expect(page.getByText("Balanced ✓")).toBeVisible();

  await page.getByRole("button", { name: "Close night" }).click();
  await expect(page.getByRole("heading", { name: "Settle up (1 pending)" })).toBeVisible();
  const payment = page.getByRole("listitem").filter({ hasText: "Dana → you" });
  await expect(payment).toContainText("₪30.00");
  await payment.getByRole("button", { name: "Mark paid" }).click();
  await expect(page.getByRole("heading", { name: /all paid/ })).toBeVisible();

  // The result reaches the leaderboard.
  await page.getByRole("link", { name: "← Group" }).click();
  await expect(page.getByText("+₪30.00").first()).toBeVisible();
});

// Right-to-left names once flipped "payer → payee" on screen, telling the wrong
// player to pay. Compare positions, because the text itself was always correct.
test("Hebrew names keep the payment arrow pointing the right way", async ({ page }) => {
  await signUp(page, "Moshe");
  await createGroup(page, "Hebrew Night");
  for (const guest of ["דנה", "יוסי"]) {
    await page.getByPlaceholder("Add a guest player (name only)").fill(guest);
    await page.getByRole("button", { name: "+ Guest" }).click();
    await expect(page.getByText(guest)).toBeVisible();
  }
  await page.getByRole("button", { name: "+ New session" }).click();

  // דנה loses 30 to יוסי.
  for (const [name, buyIn, cashOut] of [["דנה", "50", "20"], ["יוסי", "50", "80"]]) {
    await page.getByRole("combobox").selectOption({ label: `${name} (guest)` });
    await page.getByPlaceholder("Buy-in amount").fill(buyIn);
    await page.getByRole("button", { name: "Buy in" }).click();
    await page.getByPlaceholder("Cash-out amount").fill(cashOut);
    await page.getByRole("button", { name: "Set cash-out" }).click();
    await expect(page.getByPlaceholder(new RegExp(`now ₪${cashOut}`))).toBeVisible();
  }
  await page.getByRole("button", { name: "Close night" }).click();

  const payment = page.getByRole("listitem").filter({ hasText: "₪30.00" }).filter({ hasText: "→" });
  const payer = await payment.getByText("דנה").boundingBox();
  const payee = await payment.getByText("יוסי").boundingBox();
  expect(payer!.x).toBeLessThan(payee!.x);
});
