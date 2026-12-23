import { expect, test } from "@playwright/test";

import { createGroup, signUp } from "./helpers";

test("a friend opens the invite link, signs up and is in the group", async ({
  page,
  context,
  browser,
}) => {
  await signUp(page, "Idan");
  await createGroup(page, "Thursday Night");
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.getByRole("button", { name: "Copy link" }).click();
  await expect(page.getByRole("button", { name: "Copied!" })).toBeVisible();
  const link = await page.evaluate(() => navigator.clipboard.readText());
  expect(link).toMatch(/\/join\/[A-Z0-9]{6}$/);

  const friend = await (await browser.newContext()).newPage();
  await friend.goto(link);
  await expect(friend.getByText("Idan invited you to")).toBeVisible();
  await expect(friend.getByRole("heading", { name: "Thursday Night" })).toBeVisible();

  await friend.getByRole("link", { name: "Create an account to join" }).click();
  await friend.getByPlaceholder("Display name").fill("Dana");
  await friend.getByPlaceholder("Email").fill(`dana-${Date.now()}@example.com`);
  await friend.getByPlaceholder(/^Password/).fill("correct-horse-battery");
  await friend.getByRole("button", { name: "Sign up" }).click();

  // Back at the invite, now with an account.
  await expect(friend.getByText("You'll join as Dana")).toBeVisible();
  await friend.getByRole("button", { name: "Join the group" }).click();
  await expect(friend.getByRole("heading", { name: "Members (2)" })).toBeVisible();
});

test("replacing the link cuts off the old one", async ({ page }) => {
  await signUp(page, "Idan");
  await createGroup(page, "Thursday Night");
  const code = page.getByText(/^[A-Z0-9]{6}$/);
  const old = await code.innerText();

  await page.getByRole("button", { name: "Replace this link" }).click();
  await page.getByRole("button", { name: "Replace it" }).click();
  await expect(code).not.toHaveText(old);
  const current = await code.innerText();

  expect((await page.goto(`/join/${old}`))?.status()).toBe(404);
  await expect(page.getByText("This invite no longer works")).toBeVisible();
  await page.goto(`/join/${current}`);
  await expect(page.getByRole("button", { name: "Join the group" })).toBeVisible();
});

test("chat apps get a preview that names the group", async ({ page, request, baseURL }) => {
  await signUp(page, "Idan");
  await createGroup(page, "ליל פוקר"); // names in Hebrew come out intact too
  const code = await page.getByText(/^[A-Z0-9]{6}$/).innerText();

  const html = await (
    await request.get(`/join/${code}`, { headers: { "user-agent": "WhatsApp/2.24.1" } })
  ).text();
  const head = html.slice(0, html.indexOf("</head>"));
  expect(head).toContain('property="og:title" content="Join ליל פוקר on PokerNight"');
  expect(head).toContain(
    'content="Idan invited you to a home poker group. 1 player so far."',
  );
  expect(head).toContain('name="robots" content="noindex"');

  const picture = head.match(/property="og:image" content="([^"]+)"/)?.[1];
  expect(picture).toBe(new URL("/link-preview.jpg", baseURL).href);
  const res = await request.get(picture!);
  expect(res.headers()["content-type"]).toBe("image/jpeg");
});
