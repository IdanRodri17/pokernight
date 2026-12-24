import { expect, type Page, test } from "@playwright/test";

import { callApi, createGroup, signUp } from "./helpers";

/** An open night where Idan is up ₪60 and Dana, a guest, is down ₪60. */
async function openNight(page: Page) {
  await signUp(page, "Idan");
  await createGroup(page, "Thursday Night");
  const groupId = page.url().split("/").pop();
  const dana = await callApi<{ user_id: string }>(
    page,
    "POST",
    `/groups/${groupId}/members/guest`,
    { display_name: "Dana" },
  );
  const night = await callApi<{ id: string }>(page, "POST", `/groups/${groupId}/sessions`, {
    played_on: "2026-12-24",
  });
  for (const [user_id, cashOut] of [
    [undefined, 16000],
    [dana.user_id, 4000],
  ]) {
    await callApi(page, "POST", `/sessions/${night.id}/buyins`, { amount: 10000, user_id });
    await callApi(page, "PUT", `/sessions/${night.id}/cashout`, { amount: cashOut, user_id });
  }
  await page.goto(`/app/sessions/${night.id}`);
}

async function fillIn(page: Page, what: string, amount: string, paidBy: string) {
  await page.getByRole("button", { name: "Pizza, drinks, the room" }).click();
  await page.getByLabel("What was it?").fill(what);
  await page.getByLabel("How much?").fill(amount);
  await page.getByLabel("Who paid?").selectOption({ label: paidBy });
}

test("the pizza joins the poker in who pays whom", async ({ page }) => {
  await openNight(page);
  await fillIn(page, "Pizza", "90", "Dana");
  await page.getByRole("button", { name: "Split ₪90" }).click();
  await expect(page.getByText("Dana paid, ₪45 each")).toBeVisible();

  // Dana lost 60 at the table, but Idan owes 45 for the pizza.
  await page.getByRole("button", { name: "Close the night" }).click();
  const payment = page.getByRole("listitem").filter({ hasText: "Dana pays you" });
  await expect(payment).toContainText("₪15");
  await expect(page.getByText("+₪60")).toBeVisible(); // the poker result itself is untouched

  // The drinks were forgotten. Idan paid them for Dana alone.
  await fillIn(page, "Drinks", "20", "You");
  await page.getByRole("button", { name: "Some of us" }).click();
  await page.getByRole("group", { name: "They share it" }).getByRole("button").nth(1).click();
  await page.getByRole("button", { name: "Split ₪20" }).click();
  await expect(page.getByText("You paid for Dana")).toBeVisible();
  await expect(payment).toContainText("₪35");
  // The message for the group chat says why the payments differ from the results.
  await expect(page.getByRole("link", { name: "Send on WhatsApp" })).toHaveAttribute(
    "href",
    /Pizza.*paid%20by%20Dana.*Drinks.*paid%20by%20Idan/,
  );

  // After a payment was made, nothing moves until it is undone.
  await payment.getByRole("button", { name: "Mark paid" }).click();
  await expect(page.getByRole("heading", { name: "Everyone is paid" })).toBeVisible();
  await page.getByRole("button", { name: /^Pizza Dana paid/ }).click();
  await page.getByRole("button", { name: "Remove" }).click();
  await expect(page.getByText(/Someone has already paid/)).toBeVisible();
  await page.getByRole("button", { name: "Close", exact: true }).click();

  await page.getByRole("button", { name: "Undo" }).click();
  await page.getByRole("button", { name: /^Pizza Dana paid/ }).click();
  await page.getByRole("button", { name: "Remove" }).click();
  await expect(payment).toContainText("₪80"); // 60 from the game, 20 for the drinks
  await expect(page.getByText("Dana paid, ₪45 each")).toBeHidden();
});
