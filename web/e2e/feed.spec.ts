import { expect, type Page, test } from "@playwright/test";

import { callApi, createGroup, signUp } from "./helpers";

/** A hand for the feed, with the pot to tell it apart. */
const hand = (pot: number) => ({
  board: ["2H", "7S", "AH", "KD", "5C"],
  players: [
    { name: "Idan", hole_cards: ["AS", "KS"], won: true, hand_description: "Two Pair" },
    { name: "Dana", hole_cards: ["9D", "9C"], won: false, hand_description: "Pair" },
  ],
  tags: [],
  pot,
  winning_hand: "Two Pair",
});

async function hostAndFriend(page: Page, friend: Page) {
  await signUp(page, "Idan");
  await createGroup(page, "Thursday Night");
  const table = page.url().split("/").pop()!;
  const { invite_code } = await callApi<{ invite_code: string }>(page, "GET", `/groups/${table}`);
  await signUp(friend, "Dana");
  await callApi(friend, "POST", "/groups/join", { invite_code });
  return table;
}

test("the result reaches the table, which has something to say about it", async ({
  page,
  browser,
}) => {
  const friend = await (await browser.newContext()).newPage();
  const table = await hostAndFriend(page, friend);
  const night = await callApi<{ id: string }>(page, "POST", `/groups/${table}/sessions`, {
    played_on: "2026-12-24",
  });
  for (const [player, amount] of [
    [page, 8000],
    [friend, 2000],
  ] as const) {
    await callApi(player, "POST", `/sessions/${night.id}/buyins`, { amount: 5000 });
    await callApi(player, "PUT", `/sessions/${night.id}/cashout`, { amount });
  }
  await callApi(page, "POST", `/sessions/${night.id}/close`);

  await friend.goto(`/app/groups/${table}`);
  await friend.getByRole("button", { name: "Activity" }).click();
  const result = friend.getByRole("listitem").filter({ hasText: "Idan won ₪30" });
  await expect(result).toContainText("2 players · ₪100 in");
  await result.getByRole("button", { name: "React" }).click();
  await result.getByRole("button", { name: "😭" }).click();
  await expect(result.getByRole("button", { name: "😭 1" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await result.getByRole("button", { name: "Comment" }).click();
  const talk = friend.getByRole("dialog");
  await talk.getByLabel("Your comment").fill("I want a rematch");
  await talk.getByRole("button", { name: "Send" }).click();
  await expect(talk.getByRole("listitem")).toContainText("I want a rematch");
  await talk.getByRole("button", { name: "Close" }).click();
  await expect(result.getByRole("button", { name: "1 comment" })).toBeVisible();

  // The winner joins in, and as the host may delete the comment.
  await page.goto(`/app/groups/${table}?tab=activity`);
  const mine = page.getByRole("listitem").filter({ hasText: "You won ₪30" });
  await mine.getByRole("button", { name: "😭 1" }).click();
  await expect(mine.getByRole("button", { name: "😭 2" })).toBeVisible();
  await mine.getByRole("button", { name: "😭 2" }).click();
  await expect(mine.getByRole("button", { name: "😭 1" })).toBeVisible();
  await mine.getByRole("button", { name: "1 comment" }).click();
  await expect(page.getByRole("dialog")).toContainText("I want a rematch");
  await page.getByRole("button", { name: "Delete this comment" }).click();
  await expect(page.getByRole("dialog")).toContainText("Nobody has said anything yet");
  await page.getByRole("button", { name: "Close" }).click();
  await expect(mine.getByRole("button", { name: "Comment" })).toBeVisible();

  await mine.getByRole("link").click();
  await expect(page).toHaveURL(new RegExp(`/app/sessions/${night.id}`));
});

test("older events come page by page, each once", async ({ page }) => {
  await signUp(page, "Idan");
  await createGroup(page, "Thursday Night");
  const table = page.url().split("/").pop();
  for (let i = 1; i <= 17; i++) {
    await callApi(page, "POST", `/groups/${table}/hands`, hand(i * 100));
  }
  await page.goto(`/app/groups/${table}?tab=activity`);
  const pots = page.getByText(/₪\d+\spot/);
  await expect(pots).toHaveCount(15);
  await expect(pots.first()).toContainText("₪17 pot");
  await page.getByRole("button", { name: "Show older" }).click();
  await expect(pots).toHaveCount(17);
  await expect(pots.last()).toContainText("₪1 pot");
  await expect(page.getByRole("button", { name: "Show older" })).toBeHidden();
});

test("a reaction that didn't arrive is taken back", async ({ page }) => {
  await signUp(page, "Idan");
  await createGroup(page, "Thursday Night");
  const table = page.url().split("/").pop();
  await callApi(page, "POST", `/groups/${table}/hands`, hand(100));
  await page.goto(`/app/groups/${table}?tab=activity`);
  const event = page.getByRole("listitem").filter({ hasText: "won a hand" });
  await page.route("**/reactions", (route) => route.abort());
  await event.getByRole("button", { name: "React" }).click();
  await event.getByRole("button", { name: "🔥" }).click();
  await expect(event).toContainText("Couldn't reach the server");
  await expect(event.getByRole("button", { name: /🔥/ })).toBeHidden();
});
