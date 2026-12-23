import { expect, type Page, test } from "@playwright/test";

import { callApi, createGroup, signUp } from "./helpers";

// Run where it is midday right now, so that this evening is always still to come.
const offset = 12 - new Date().getUTCHours();
test.use({ timezoneId: `Etc/GMT${offset > 0 ? "-" : "+"}${Math.abs(offset)}` });

const tonight = (page: Page) =>
  page.evaluate(() => {
    const now = new Date();
    const two = (n: number) => String(n).padStart(2, "0");
    return `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}T20:30`;
  });

async function plan(page: Page, when: string, where: string) {
  await page.getByRole("button", { name: /Plan the next game/ }).click();
  await page.getByLabel("When").fill(when);
  await page.getByLabel("Where").fill(where);
  await page.getByRole("button", { name: "Plan it" }).click();
}

test("plan a game, see who is in, and start it on the evening", async ({ page, browser }) => {
  await signUp(page, "Idan");
  await createGroup(page, "Thursday Night");
  const code = await page.getByText(/^[A-Z0-9]{6}$/).innerText();
  await page.getByPlaceholder("Add a guest player (name only)").fill("Moshe");
  await page.getByRole("button", { name: "+ Guest" }).click();
  await plan(page, await tonight(page), "Dana's place");

  const card = page.getByRole("article");
  await expect(card).toContainText("Tonight");
  await expect(card).toContainText("In (1)Idan");
  await expect(card).toContainText("No answer (1)Moshe");

  // A friend answers on their own phone, and changes their mind.
  const friend = await (await browser.newContext()).newPage();
  await signUp(friend, "Dana");
  const group = await callApi<{ id: string }>(friend, "POST", "/groups/join", {
    invite_code: code,
  });
  await friend.goto(`/app/groups/${group.id}`);
  await friend.getByRole("button", { name: "Can't" }).click();
  await expect(friend.getByRole("article")).toContainText("Can't (1)Dana");
  await friend.getByRole("button", { name: "I'm in" }).click();
  await expect(friend.getByRole("article")).toContainText("In (2)Idan, Dana");
  await expect(friend.getByRole("button", { name: "Cancel game" })).toBeHidden();

  // The host answers for the guest, who has no phone in this.
  await page.getByRole("button", { name: "Answer for a guest" }).click();
  await page.getByRole("button", { name: "Maybe" }).last().click();
  await expect(card).toContainText("In (2)Idan, Dana");
  await expect(card).toContainText("Maybe (1)Moshe");

  await page.getByRole("button", { name: "Start the night" }).click();
  await expect(page).toHaveURL(/\/app\/sessions\//);
  await page.getByRole("link", { name: "← Group" }).click();
  await expect(page.getByRole("button", { name: /Plan the next game/ })).toBeVisible();
});

test("change the time and place, then cancel", async ({ page }) => {
  await signUp(page, "Idan");
  await createGroup(page, "Thursday Night");
  await plan(page, "2099-01-08T20:30", "Dana's place");
  const card = page.getByRole("article");
  // The clock follows the phone's settings, so either form is right.
  await expect(card).toContainText(/Thursday, January 8 at (20:30|8:30\sPM)/);
  await expect(page.getByRole("button", { name: "Start the night" })).toBeHidden();

  await page.getByRole("button", { name: "Change time or place" }).click();
  await page.getByLabel("When").fill("2099-01-09T21:00");
  await page.getByLabel("Where").fill("Omer's place");
  await page.getByRole("button", { name: "Save" }).last().click();
  await expect(card).toContainText(/Friday, January 9 at (21:00|9:00\sPM)/);
  await expect(card).toContainText("Omer's place");

  await page.getByRole("button", { name: "Cancel game" }).click();
  await page.getByRole("button", { name: "Cancel it" }).click();
  await expect(card).toBeHidden();
});

test("the game goes into a calendar, for members only", async ({ page, browser }) => {
  await signUp(page, "Idan");
  await createGroup(page, "ליל פוקר");
  await plan(page, "2099-01-08T20:30", "Dana's place");
  await page.getByRole("button", { name: "Add to calendar" }).click();
  const start = (await page.evaluate(() => new Date("2099-01-08T20:30").toISOString()))
    .replace(/[-:]|\.\d{3}/g, "");
  await expect(page.getByRole("link", { name: "Google" })).toHaveAttribute(
    "href",
    new RegExp(`calendar\\.google\\.com.*dates=${start}`),
  );

  const path = await page.getByRole("link", { name: "Apple or Outlook" }).getAttribute("href");
  const file = await page.request.get(path!);
  expect(file.headers()["content-type"]).toBe("text/calendar; charset=utf-8");
  const text = await file.text();
  expect(text).toContain("SUMMARY:Poker: ליל פוקר");
  expect(text).toContain(`DTSTART:${start}`);

  const outsider = await (await browser.newContext()).newPage();
  await signUp(outsider, "Noa");
  expect((await outsider.request.get(path!)).status()).toBe(404);
});
