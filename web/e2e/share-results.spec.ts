import { expect, type Locator, test } from "@playwright/test";

import { callApi, createGroup, signUp } from "./helpers";

/** The message inside a WhatsApp link, without its invisible direction marks. */
async function message(link: Locator) {
  const url = new URL((await link.getAttribute("href"))!);
  expect(url.origin + url.pathname).toBe("https://wa.me/");
  return url.searchParams.get("text")!.replaceAll("\u200e", "");
}

test("send the results and remind whoever hasn't paid", async ({ page }) => {
  await signUp(page, "Idan");
  await createGroup(page, "Thursday Night");
  const groupId = page.url().split("/").pop();
  const guest = await callApi<{ user_id: string }>(
    page,
    "POST",
    `/groups/${groupId}/members/guest`,
    { display_name: "דניאל" },
  );
  const night = await callApi<{ id: string }>(page, "POST", `/groups/${groupId}/sessions`, {
    played_on: "2026-12-24",
    title: "Last game of the year",
  });
  for (const [user_id, amount] of [
    [undefined, 8000],
    [guest.user_id, 2000],
  ]) {
    await callApi(page, "POST", `/sessions/${night.id}/buyins`, { amount: 5000, user_id });
    await callApi(page, "PUT", `/sessions/${night.id}/cashout`, { amount, user_id });
  }
  await callApi(page, "POST", `/sessions/${night.id}/close`);
  await page.goto(`/app/sessions/${night.id}`);

  const send = page.getByRole("link", { name: "Send on WhatsApp" });
  const text = await message(send);
  expect(text).toContain("🃏 Last game of the year, Thursday, December 24");
  expect(text).toContain("Idan +₪30.00\nדניאל -₪30.00");
  expect(text).toContain("דניאל pays Idan ₪30.00");
  expect(text).toContain(`/app/sessions/${night.id}`);

  const remind = page.getByRole("link", { name: "Remind" });
  expect(await message(remind)).toBe(
    "Hi דניאל, you owe me ₪30.00 from poker on Thursday, December 24 🙂",
  );

  await page.getByRole("button", { name: "Mark paid" }).click();
  await expect(remind).toBeHidden();
  expect(await message(send)).toContain("דניאל pays Idan ₪30.00 ✓ paid");
});

test("Venmo is offered for dollars only", async ({ browser }) => {
  for (const [currency, venmo] of [
    ["ILS", 0],
    ["USD", 1],
  ] as const) {
    const host = await (await browser.newContext()).newPage();
    await signUp(host, "Dana");
    const group = await callApi<{ id: string; invite_code: string }>(host, "POST", "/groups", {
      name: `Night in ${currency}`,
      currency,
    });
    const loser = await (await browser.newContext()).newPage();
    await signUp(loser, "Idan");
    await callApi(loser, "POST", "/groups/join", { invite_code: group.invite_code });
    const night = await callApi<{ id: string }>(host, "POST", `/groups/${group.id}/sessions`, {
      played_on: "2026-12-24",
    });
    for (const [player, amount] of [
      [host, 8000],
      [loser, 2000],
    ] as const) {
      await callApi(player, "POST", `/sessions/${night.id}/buyins`, { amount: 5000 });
      await callApi(player, "PUT", `/sessions/${night.id}/cashout`, { amount });
    }
    await callApi(host, "POST", `/sessions/${night.id}/close`);

    await loser.goto(`/app/sessions/${night.id}`);
    await loser.getByRole("button", { name: "Settle up" }).click();
    await expect(loser.getByRole("link", { name: "PayPal" })).toBeVisible();
    await expect(loser.getByRole("link", { name: "Venmo" })).toHaveCount(venmo);
    await expect(loser.getByRole("link", { name: "Remind" })).toBeHidden(); // not to yourself
  }
});
