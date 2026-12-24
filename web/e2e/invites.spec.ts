import { expect, type Page, test } from "@playwright/test";

import { createGroup, signUp } from "./helpers";

const openInvite = (page: Page) => page.getByRole("button", { name: /^Invite/ }).click();
const codeOf = (page: Page) => page.getByRole("dialog").getByText(/^[A-Z0-9]{6}$/);

test("a friend opens the invite, signs up and sits at the table", async ({ page, browser }) => {
  await signUp(page, "Idan");
  await createGroup(page, "Thursday Night");
  await openInvite(page);
  // In place of the phone's own share sheet.
  await page.evaluate(() => {
    navigator.share = async (data) => sessionStorage.setItem("shared", JSON.stringify(data));
  });
  await page.getByRole("button", { name: "Send the link" }).click();
  const shared = await page.waitForFunction(() => sessionStorage.getItem("shared"));
  const { text, url } = JSON.parse((await shared.jsonValue())!);
  expect(text).toBe("There's a seat for you at Thursday Night");
  expect(url).toMatch(/\/join\/[A-Z0-9]{6}$/);

  const friend = await (await browser.newContext()).newPage();
  await friend.goto(url);
  await expect(friend.getByRole("heading", { name: "Idan saved you a seat" })).toBeVisible();
  await friend.getByRole("link", { name: "Take your seat" }).click();
  await friend.getByLabel("Your name").fill("Dana");
  await friend.getByLabel("Email").fill(`dana-${Date.now()}@example.com`);
  await friend.getByLabel("Password").fill("correct-horse-battery");
  await friend.getByRole("button", { name: "Sign up" }).click();

  // Back at the invite, now with an account.
  await expect(friend.getByText("You play as Dana")).toBeVisible();
  await friend.getByRole("button", { name: "Take your seat" }).click();
  await expect(friend.getByRole("link", { name: "You results" })).toBeVisible();
  await expect(friend.getByRole("link", { name: /^Idan/ })).toBeVisible();
});

test("replacing the invite cuts off the old one", async ({ page }) => {
  await signUp(page, "Idan");
  await createGroup(page, "Thursday Night");
  await openInvite(page);
  const old = await codeOf(page).innerText();

  await page.getByRole("button", { name: "Replace the link and code" }).click();
  await page.getByRole("button", { name: "Replace them" }).click();
  await expect(codeOf(page)).not.toHaveText(old);
  const current = await codeOf(page).innerText();

  expect((await page.goto(`/join/${old}`))?.status()).toBe(404);
  await expect(page.getByRole("heading", { name: "This invite no longer works" })).toBeVisible();
  await page.goto(`/join/${current}`);
  await expect(page.getByRole("button", { name: "Take your seat" })).toBeVisible();

  // Pasting the whole message works like typing the code.
  await page.goto("/app");
  await page.getByRole("button", { name: "Join with a code" }).click();
  const field = page.getByLabel("Invite code or link");
  await field.fill(`There's a seat for you https://pokernight.example/join/${current}?from=chat`);
  await expect(field).toHaveValue(current);
  await page.getByRole("button", { name: "Join", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Thursday Night" })).toBeVisible();
});

test("chat apps get a preview that names the table", async ({ page, request, baseURL }) => {
  await signUp(page, "Idan");
  await createGroup(page, "ליל פוקר"); // names in Hebrew come out intact too
  await openInvite(page);
  const code = await codeOf(page).innerText();

  const html = await (
    await request.get(`/join/${code}`, { headers: { "user-agent": "WhatsApp/2.24.1" } })
  ).text();
  const head = html.slice(0, html.indexOf("</head>"));
  expect(head).toContain(
    'property="og:title" content="There&#x27;s a seat for you at ליל פוקר"',
  );
  expect(head).toContain('content="Idan invited you to a home poker table. 1 player so far."');
  expect(head).toContain('name="robots" content="noindex"');

  const picture = head.match(/property="og:image" content="([^"]+)"/)?.[1];
  expect(picture).toBe(new URL("/link-preview.jpg", baseURL).href);
  const res = await request.get(picture!);
  expect(res.headers()["content-type"]).toBe("image/jpeg");
});
