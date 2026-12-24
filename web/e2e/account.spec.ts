import { readFile } from "node:fs/promises";

import { expect, test } from "@playwright/test";

import { createGroup, signUp } from "./helpers";

test("take your data along, then delete your account", async ({ page }) => {
  await signUp(page, "Idan");
  await createGroup(page, "Thursday Night");
  await page.goto("/app/me/settings");

  const saving = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download all of it" }).click();
  const file = await saving;
  expect(file.suggestedFilename()).toBe("my-pokernight-data.json");
  const data = JSON.parse(await readFile(await file.path(), "utf8"));
  expect(data.you.name).toBe("Idan");
  expect(data.tables[0].table).toBe("Thursday Night");

  await page.getByRole("button", { name: "Delete my account" }).click();
  const sheet = page.getByRole("dialog", { name: "Delete your account?" });
  await expect(sheet.getByText("Thursday Night is deleted with all its nights")).toBeVisible();
  await sheet.getByLabel("Your password").fill("wrong-horse-battery");
  await sheet.getByRole("button", { name: "Delete my account" }).click();
  await expect(sheet.getByText("That isn't your password")).toBeVisible();
  await sheet.getByLabel("Your password").fill("correct-horse-battery");
  await sheet.getByRole("button", { name: "Delete my account" }).click();
  await expect(page.getByRole("heading", { name: "Your account is deleted" })).toBeVisible();

  // There is no way back in.
  await page.goto("/app");
  await expect(page).toHaveURL(/\/login/);
  await page.getByLabel("Email").fill(data.you.email);
  await page.getByLabel("Password").fill("correct-horse-battery");
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page.getByText("Invalid email or password")).toBeVisible();
});

// Google Play links here, for people who don't have the app any more.
test("anybody can read how to delete an account", async ({ page }) => {
  await page.goto("/privacy");
  await page.getByRole("link", { name: "read what happens when you delete it" }).click();
  await expect(page.getByRole("heading", { name: "Delete your account" })).toBeVisible();
  await page.getByRole("link", { name: "Open my account" }).click();
  await expect(page).toHaveURL(/\/login\?callbackUrl=.*settings/);
});
