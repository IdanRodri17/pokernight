import { expect, type Page } from "@playwright/test";

/** Sign up a brand-new user through the real form and land on the app home. */
export async function signUp(page: Page, name: string) {
  const unique = `${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
  await page.goto("/signup");
  await page.getByPlaceholder("Display name").fill(name);
  await page.getByPlaceholder("Email").fill(`${name.toLowerCase()}-${unique}@example.com`);
  await page.getByPlaceholder(/^Password/).fill("correct-horse-battery");
  await page.getByRole("button", { name: "Sign up" }).click();
  await expect(page).toHaveURL(/\/app$/);
}

/** Create a group from the app home and open its dashboard. */
export async function createGroup(page: Page, name: string) {
  await page.getByPlaceholder("New group name").fill(name);
  await page.getByRole("button", { name: "Create" }).click();
  await page.getByRole("link", { name: new RegExp(name) }).click();
  await expect(page.getByText("Invite code", { exact: false })).toBeVisible();
}
