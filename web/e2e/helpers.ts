import { expect, type Page } from "@playwright/test";

/** Sign up a brand-new user through the real form and land on the app home. */
export async function signUp(page: Page, name: string) {
  const unique = `${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
  await page.goto("/signup");
  await page.getByPlaceholder("Display name").fill(name);
  await page.getByPlaceholder("Email").fill(`${name.toLowerCase()}-${unique}@example.com`);
  await page.getByPlaceholder(/^Password/).fill("correct-horse-battery");
  await page.getByRole("button", { name: "Sign up" }).click();
  // Passwords are slow to hash on purpose, and a server that just started is slower still.
  await expect(page).toHaveURL(/\/app$/, { timeout: 15_000 });
}

/** Create a group from the app home and open its dashboard. */
export async function createGroup(page: Page, name: string) {
  await page.getByPlaceholder("New group name").fill(name);
  await page.getByRole("button", { name: "Create" }).click();
  await page.getByRole("link", { name: new RegExp(name) }).click();
  await expect(page.getByText("Invite code", { exact: false })).toBeVisible();
}

const API_URL =
  process.env.E2E_API_URL ?? process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

/** Call the API as the signed-in user, to prepare data the test isn't about. */
export async function callApi<T>(
  page: Page,
  method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE",
  path: string,
  data?: unknown,
): Promise<T> {
  const session = await (await page.request.get("/api/auth/session")).json();
  const res = await page.request.fetch(API_URL + path, {
    method,
    data,
    headers: { Authorization: `Bearer ${session.accessToken}` },
  });
  expect(res.ok(), `${method} ${path} answered ${res.status()}`).toBeTruthy();
  return res.status() === 204 ? (undefined as T) : res.json();
}
