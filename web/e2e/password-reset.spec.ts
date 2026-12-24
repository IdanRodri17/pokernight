import { expect, type Page, test } from "@playwright/test";

import { signUp } from "./helpers";
import { Mailbox } from "./mailbox";

const PORT = Number(process.env.E2E_SMTP_PORT);
const mailbox = new Mailbox();

test.describe("a forgotten password", () => {
  test.skip(!PORT, "needs an API that sends its emails here (see README, Tests)");
  // One after the other: there is only one port to receive emails on.
  test.describe.configure({ mode: "serial" });
  test.beforeAll(() => mailbox.open(PORT));
  test.afterAll(() => mailbox.close());

  async function logIn(page: Page, email: string, password: string) {
    await page.getByLabel("Email").fill(email);
    await page.getByLabel("Password").fill(password);
    await page.getByRole("button", { name: "Log in" }).click();
  }

  test("a link by email leads back into the account", async ({ page, browser }) => {
    // Logged in on one phone...
    await signUp(page, "Idan");
    const { user } = await (await page.request.get("/api/auth/session")).json();

    // ...and locked out on another.
    const other = await (await browser.newContext()).newPage();
    await other.goto("/login");
    await other.getByRole("link", { name: "Forgot your password?" }).click();
    // The login page has a field for the email too, so wait for the next page.
    await expect(other.getByRole("heading", { name: "Forgot your password?" })).toBeVisible();
    await other.getByLabel("Email").fill(user.email);
    await other.getByRole("button", { name: "Email me a link" }).click();
    await expect(other.getByRole("heading", { name: "Look in your inbox" })).toBeVisible();

    const mine = () => mailbox.emails.filter((email) => email.to === user.email);
    await expect.poll(() => mine().length).toBe(1);
    const link = mine()[0].text.match(/https?:\/\/\S+\/reset-password#\w+/)![0];

    await other.goto(link);
    await other.getByLabel("New password").fill("new-horse-battery");
    await other.getByRole("button", { name: "Save the new password" }).click();
    await expect(other.getByRole("heading", { name: "You have a new password" })).toBeVisible();
    await other.getByRole("link", { name: "Log in" }).click();
    await logIn(other, user.email, "correct-horse-battery");
    await expect(other.getByText("Invalid email or password")).toBeVisible();
    await logIn(other, user.email, "new-horse-battery");
    await expect(other).toHaveURL(/\/app$/);

    // Whoever was still logged in with the old password is out.
    await page.goto("/app");
    await expect(page).toHaveURL(/\/login/);

    // The link is used up, and says what to do about it.
    await other.goto("about:blank");
    await other.goto(link);
    await other.getByLabel("New password").fill("third-horse-battery");
    await other.getByRole("button", { name: "Save the new password" }).click();
    await expect(other.getByText("This link was used already")).toBeVisible();
    await other.getByRole("link", { name: "Get a new link" }).click();
    await expect(other.getByRole("button", { name: "Email me a link" })).toBeVisible();
  });

  test("an address without an account gets the same answer, and no email", async ({ page }) => {
    const email = `nobody-${Date.now()}@example.com`;
    await page.goto("/forgot-password");
    await page.getByLabel("Email").fill(email);
    await page.getByRole("button", { name: "Email me a link" }).click();
    await expect(page.getByRole("heading", { name: "Look in your inbox" })).toBeVisible();
    await page.waitForTimeout(1000);
    expect(mailbox.emails.filter(({ to }) => to === email)).toEqual([]);
  });
});

test("a link that lost its end says so", async ({ page }) => {
  await page.goto("/reset-password");
  await expect(page.getByText("Part of the link is missing", { exact: false })).toBeVisible();
  await expect(page.getByRole("link", { name: "Get a new link" })).toBeVisible();
});

test("asking for a link without a connection says so, and keeps the address", async ({ page }) => {
  await page.route("**/auth/password-reset", (route) => route.abort());
  await page.goto("/forgot-password");
  await page.getByLabel("Email").fill("idan@example.com");
  await page.getByRole("button", { name: "Email me a link" }).click();
  await expect(page.getByText("Couldn't reach the server. Try again.")).toBeVisible();
  await expect(page.getByLabel("Email")).toHaveValue("idan@example.com");
});
