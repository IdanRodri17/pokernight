import { type Page, expect, test } from "@playwright/test";

import { callApi, createGroup, signUp, startNight } from "./helpers";

const level = (small: number, minutes: number) => ({
  is_break: small === 0,
  small_blind: small,
  big_blind: 2 * small,
  ante: 0,
  duration_min: minutes,
});

/** A night where Idan, Dana, Omer and Noa each put in 100. */
async function buyIns(page: Page): Promise<{ groupId: string }> {
  await signUp(page, "Idan");
  await createGroup(page, "Thursday Night");
  const groupId = new URL(page.url()).pathname.split("/").pop()!;
  await startNight(page);
  const nightId = new URL(page.url()).pathname.split("/").pop()!;
  await callApi(page, "POST", `/sessions/${nightId}/buyins`, { amount: 10000 });
  for (const display_name of ["Dana", "Omer", "Noa"]) {
    const guest = await callApi<{ user_id: string }>(
      page,
      "POST",
      `/groups/${groupId}/members/guest`,
      { display_name },
    );
    await callApi(page, "POST", `/sessions/${nightId}/buyins`, {
      user_id: guest.user_id,
      amount: 10000,
    });
  }
  return { groupId };
}

test("play a tournament, from the first level to the prizes", async ({ page }) => {
  const { groupId } = await buyIns(page);
  await callApi(page, "POST", `/groups/${groupId}/blind-structures`, {
    name: "Quick one",
    levels: [level(25, 10), level(50, 10), level(0, 5), level(100, 10)],
  });

  await page.clock.install();
  await page.getByRole("link", { name: "Playing a tournament? Start the clock" }).click();
  await page.getByLabel("Blinds").selectOption("Quick one");
  await page.getByRole("button", { name: "Start the clock" }).click();
  await expect(page.getByText("Level 1", { exact: true })).toBeVisible();
  await expect(page.getByText("25 / 50", { exact: true })).toBeVisible();
  await expect(page.getByText("Then 50 / 100, break in 20 min")).toBeVisible();

  await page.clock.fastForward("10:00");
  await expect(page.getByText("Level 2", { exact: true })).toBeVisible();
  await expect(page.getByText("Then a break of 5 minutes")).toBeVisible();

  // Half an hour of pizza doesn't cost any time, not even when the phone was put away.
  await page.clock.fastForward("10:00");
  await expect(page.getByText("After the break")).toBeVisible();
  await page.getByRole("button", { name: "Pause" }).click();
  await page.clock.fastForward("30:00");
  await page.reload();
  await expect(page.getByText("Break", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Go on" }).click();
  await page.clock.fastForward("05:00");
  await expect(page.getByText("This is the last level")).toBeVisible();

  await page.getByRole("button", { name: "4 of 4 left, ₪400 in the pot" }).click();
  for (const name of ["Noa", "Omer", "Dana"]) {
    await page.getByRole("button", { name: `${name} Playing` }).click();
  }
  await expect(page.getByRole("button", { name: "Dana 2nd" })).toBeVisible();
  await page.getByRole("button", { name: "Close", exact: true }).click();
  await expect(page.getByText("You win the tournament")).toBeVisible();

  await page.getByRole("link", { name: "Give out the prizes" }).click();
  await page.getByRole("button", { name: "2", exact: true }).click();
  await expect(page.getByLabel("Who finished 2nd?")).toHaveValue(/.+/);
  await expect(page.getByText("₪260")).toBeVisible();
  await page.getByLabel("Percent for 1st").fill("70");
  await expect(page.getByText("That is 105% of the pot. 5% too much.")).toBeVisible();
  await page.getByLabel("Percent for 2nd").fill("30");
  await page.getByRole("button", { name: "Give out ₪400" }).click();

  // The prizes are cash-outs, so everything after a cash game works here too.
  await expect(page.getByRole("heading", { name: "Your night: +₪180" })).toBeVisible();
  await page.getByRole("button", { name: "Close the night" }).click();
  await expect(page.getByText("You win the tournament")).toBeVisible();
  await expect(page.getByRole("heading", { name: "3 payments left" })).toBeVisible();
  await page.getByRole("link", { name: "Back to the table" }).click();
  await expect(page.getByRole("link", { name: /Tournament/ })).toBeVisible();
});

test("blinds of your own, for tonight and for next time", async ({ page }) => {
  await buyIns(page);
  await page.getByRole("link", { name: "Playing a tournament? Start the clock" }).click();
  const list = page.getByRole("main").getByRole("listitem");
  await expect(list.first()).toHaveText("125 / 5018 min");

  // The big blind moves along with the small one.
  await page.getByRole("button", { name: "Change" }).click();
  const first = page.getByRole("group", { name: "Level 1", exact: true });
  await first.getByLabel("Small blind").fill("50");
  await expect(first.getByLabel("Big blind")).toHaveValue("100");
  await first.getByLabel("Big blind").fill("40");
  await expect(page.getByText("the big blind can't be smaller")).toBeVisible();
  await first.getByLabel("Big blind").fill("100");
  await first.getByLabel("Minutes").fill("25");
  await page.getByRole("button", { name: "Remove Level 2", exact: true }).click();
  await page.getByLabel("Name them").fill("Our usual");
  await page.getByRole("button", { name: "Save and use" }).click();
  await expect(list.first()).toHaveText("150 / 10025 min");

  await page.reload();
  const saved = page.getByRole("combobox", { name: "Blinds" });
  await saved.selectOption("Our usual");
  await expect(list.first()).toHaveText("150 / 10025 min");
  await page.getByRole("button", { name: "Change" }).click();
  await page.getByRole("button", { name: "Delete these blinds" }).click();
  await expect(saved).toBeHidden();
  await expect(list.first()).toHaveText("125 / 5018 min");
});
