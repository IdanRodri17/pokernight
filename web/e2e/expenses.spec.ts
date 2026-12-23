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

async function addExpense(page: Page, what: string, amount: string, paidBy: string) {
  await page.getByRole("button", { name: /Pizza, drinks, the room/ }).click();
  await page.getByLabel("What was it for?").fill(what);
  await page.getByRole("textbox", { name: "Amount", exact: true }).fill(amount);
  await page.getByLabel("Paid by").selectOption({ label: paidBy });
}

test("the pizza joins the poker in who pays whom", async ({ page }) => {
  await openNight(page);
  await addExpense(page, "Pizza", "90", "Dana");
  await page.getByRole("button", { name: "Add expense" }).click();
  await expect(page.getByText("Dana paid. Everyone's share is ₪45.00")).toBeVisible();

  // Dana lost 60 at the table, but Idan owes 45 for the pizza.
  await page.getByRole("button", { name: "Close night" }).click();
  const payment = page.getByRole("listitem").filter({ hasText: "Dana → you" });
  await expect(payment).toContainText("₪15.00");
  await expect(page.getByText("+₪60.00").or(page.getByText("₪60.00", { exact: true })).first())
    .toBeVisible(); // the poker result itself is untouched

  // The drinks were forgotten. Idan paid them for Dana alone.
  await addExpense(page, "Drinks", "20", "You");
  await page.getByRole("button", { name: "Some of us" }).click();
  await page.getByRole("group").getByRole("button", { name: "Dana" }).click();
  await page.getByRole("button", { name: "Add expense" }).click();
  await expect(payment).toContainText("₪35.00");

  // After a payment was made, nothing moves until it is undone.
  await payment.getByRole("button", { name: "Mark paid" }).click();
  await expect(page.getByRole("heading", { name: /all paid/ })).toBeVisible();
  await page.getByRole("button", { name: "Remove", exact: true }).first().click();
  await expect(page.getByText(/Someone has already paid/)).toBeVisible();
  await expect(page.getByText("Pizza", { exact: true })).toBeVisible();
});
