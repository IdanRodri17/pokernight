import { expect, test } from "@playwright/test";

const API_URL = process.env.E2E_API_URL ?? "";

// Limits and security headers exist only in production, behind the gateway.
test.skip(!API_URL.startsWith("https://"), "needs the production setup");

test("after ten wrong passwords, logging in says to wait", async ({ page, request }) => {
  const email = `idan-${Date.now()}@example.com`;
  const password = "correct-horse-battery";
  const account = { email, password, display_name: "Idan" };
  expect((await request.post(`${API_URL}/auth/signup`, { data: account })).status()).toBe(201);
  const guesses = Array.from({ length: 10 }, (_, i) =>
    request.post(`${API_URL}/auth/login`, { data: { email, password: `guess-number-${i}` } }),
  );
  for (const guess of await Promise.all(guesses)) expect(guess.status()).toBe(401);

  await page.goto("/login");
  await page.locator("input[type=email]").fill(email);
  await page.locator("input[type=password]").fill(password);
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page.getByText("Too many wrong passwords.", { exact: false })).toBeVisible();
});

// The production setup of the tests has no mail server.
test("without a mail server nobody is promised a new password", async ({ page, request }) => {
  const answer = await request.get(`${API_URL}/auth/password-reset`);
  test.skip((await answer.json()).available, "this server can send emails");
  await page.goto("/login");
  await expect(page.getByRole("button", { name: "Log in" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Forgot your password?" })).toBeHidden();
});

test("the security headers are there, and don't block the app itself", async ({ page }) => {
  const blocked: string[] = [];
  page.on("console", (message) => {
    if (message.text().includes("Content Security Policy")) blocked.push(message.text());
  });
  const response = await page.goto("/", { waitUntil: "networkidle" });
  const headers = response!.headers();
  expect(headers["content-security-policy"]).toContain("frame-ancestors 'none'");
  expect(headers["strict-transport-security"]).toBeTruthy();
  expect(blocked).toEqual([]);
});
