import { expect, test } from "@playwright/test";

import { callApi, signUp } from "./helpers";

test("from the home page into a full table, without signing up", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Look around first" }).click();
  await expect(page).toHaveURL(/\/app$/, { timeout: 30_000 });
  await expect(page.getByText("This is a demo with made-up friends")).toBeVisible();

  await page.getByRole("link", { name: /The Kitchen Table/ }).click();
  await page.getByRole("button", { name: "Standings" }).click();
  const standings = page.getByRole("main").getByRole("listitem");
  await expect(standings.filter({ hasText: "Dana" })).toContainText("+$330");
  await expect(standings.filter({ hasText: "You" })).toContainText("+$240.50");

  // Coming back opens the same demo instead of making another one.
  const [table] = await callApi<{ id: string }[]>(page, "GET", "/groups");
  await page.goto("/");
  await page.getByRole("button", { name: "Look around first" }).click();
  await expect(page).toHaveURL(/\/app$/);
  expect((await callApi<{ id: string }[]>(page, "GET", "/groups"))[0].id).toBe(table.id);

  // Whoever likes it signs up, and starts with an empty account of their own.
  await page.getByRole("link", { name: "Sign up" }).click();
  await expect(page).toHaveURL(/\/signup$/);
  await signUp(page, "Idan");
  await expect(page.getByText("Where do you play?")).toBeVisible();
  await expect(page.getByText("This is a demo")).toBeHidden();
});

test("a demo that is already deleted makes room for a new one", async ({ page }) => {
  await signUp(page, "Idan");
  await page.goto("/");
  await page.route(
    "**/auth/me",
    (route) =>
      route.fulfill({
        status: 401,
        headers: { "access-control-allow-origin": "*" },
        json: { detail: "User not found" },
      }),
    { times: 1 }, // the new demo is accepted
  );
  await page.getByRole("button", { name: "Look around first" }).click();
  await expect(page).toHaveURL(/\/app$/, { timeout: 30_000 });
  await expect(page.getByRole("link", { name: /The Kitchen Table/ })).toBeVisible();
});

test("a demo that can't start says so and can be tried again", async ({ page }) => {
  await page.goto("/");
  await page.route("**/demo", (route) => route.abort());
  const button = page.getByRole("button", { name: "Look around first" });
  await button.click();
  await expect(page.getByText("Couldn't reach the server. Try again.")).toBeVisible();
  await page.unroute("**/demo");
  await button.click();
  await expect(page).toHaveURL(/\/app$/, { timeout: 30_000 });
});
