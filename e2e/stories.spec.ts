import { test, expect } from "@playwright/test";
import { enterClassroomWithCode, signInTeacher, signOutViaDemo } from "./helpers";

test("today, explicit read, archive filters in URL, series links, unavailable and narration error", async ({ page, context }) => {
  await enterClassroomWithCode(page, "Amina");
  await page.goto("/learn/stories/today");
  await expect(page.getByRole("heading", { level: 1, name: "Luqman’s advice to his son" })).toBeVisible();
  await expect(page.getByText("Surah Luqman 31:12–19")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Think about it" })).toBeVisible();
  // No autoplay: nothing is playing and text is already present
  expect(await page.locator("audio").count()).toBe(0);
  await page.getByRole("button", { name: "Play narration" }).click();
  await expect(page.getByText(/Audio couldn’t load|Read aloud by your device/).first()).toBeVisible();

  // Offline: reading stays, saving refused without optimistic confirmation
  await context.setOffline(true);
  await expect(page.getByText(/You’re offline\. You can keep reading/)).toBeVisible();
  await page.getByRole("button", { name: "Mark as read" }).click();
  await expect(page.getByText(/You’re offline\. Nothing was sent/)).toBeVisible();
  await expect(page.getByText("Marked as read")).toHaveCount(0);
  await context.setOffline(false);
  await page.getByRole("button", { name: "Try again", exact: true }).last().click();
  await expect(page.getByText("Marked as read")).toBeVisible();

  // Archive with filters preserved in URL and on Back
  await page.goto("/learn/stories");
  await page.getByLabel("Series").selectOption("musa");
  await expect(page).toHaveURL(/series=musa/);
  await page.getByLabel("Reading").selectOption("unread");
  await expect(page).toHaveURL(/read=unread/);
  await expect(page.getByRole("status").filter({ hasText: /stor/ })).toHaveText("1 story");
  await page.getByRole("link", { name: /The path through the sea/ }).click();
  await expect(page.getByRole("heading", { level: 1, name: "The path through the sea" })).toBeVisible();
  await expect(page.getByRole("link", { name: /Part 2: The fire on the mountain/ })).toBeVisible();
  await page.getByRole("link", { name: "← Back to archive" }).click();
  await expect(page).toHaveURL(/series=musa/);
  await expect(page).toHaveURL(/read=unread/);
  await page.goBack();
  await page.goBack();
  await expect(page).toHaveURL(/series=musa/);

  // Missing narration file → recoverable error, story still readable
  await page.goto("/learn/stories/yunus-in-the-whale");
  await page.getByRole("button", { name: "Play narration" }).click();
  await expect(page.getByText("Audio couldn’t load.")).toBeVisible();
  await expect(page.getByRole("alert").getByRole("button", { name: /Try again/ })).toBeVisible();
  await expect(page.getByText(/In the darkness inside the fish/)).toBeVisible();

  // Future and unknown stories share one unavailable screen
  await page.goto("/learn/stories/sulayman-and-the-ant");
  await expect(page.getByRole("heading", { name: "This story isn’t available" })).toBeVisible();
  await page.goto("/learn/stories/does-not-exist");
  await expect(page.getByRole("heading", { name: "This story isn’t available" })).toBeVisible();
});

test("teacher: duplicate story date recovery, then moving today's story leaves learners a no-story day", async ({ page }) => {
  await signInTeacher(page, "/teach/stories");
  // gap visible in agenda
  await expect(page.getByText("Gap · no story scheduled").first()).toBeVisible();
  // schedule the draft onto an occupied date (today has Luqman)
  await page.getByRole("link", { name: "The young people of the cave", exact: true }).click();
  await page.waitForURL(/\/teach\/stories\/[^/?]+$/);
  const today = await page.evaluate(() =>
    new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date()),
  );
  await page.getByLabel("Date").fill(today);
  await page.getByLabel("Status").selectOption("scheduled");
  await page.getByRole("button", { name: "Save and schedule" }).click();
  await expect(page.getByText("A story is already scheduled for this date. Choose a different day or edit that story.")).toBeVisible();
  await expect(page.getByRole("link", { name: /Edit “Luqman’s advice to his son”/ })).toBeVisible();
  await page.getByRole("button", { name: "Use next free date" }).click();
  await page.getByRole("button", { name: "Save and schedule" }).click();
  await expect(page.getByText(/Story scheduled for .* \(cohort time, Eastern Time \(ET\)\)\./).first()).toBeVisible();

  // Move today's live story → confirmation about live links
  await page.goto("/teach/stories");
  await page.getByRole("link", { name: "Luqman’s advice to his son", exact: true }).click();
  await page.waitForURL("**/teach/stories/st-luqman");
  await page.getByLabel("Status").selectOption("draft");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  const dlg = page.getByRole("alertdialog", { name: "This story is already live" });
  await expect(dlg.getByRole("button", { name: "Keep it live" })).toBeFocused();
  await dlg.getByRole("button", { name: "Change anyway" }).click();
  await expect(page.getByText("Draft saved.").first()).toBeVisible();

  // Preview route uses learner layout with a label
  await page.getByRole("link", { name: "Preview learner view" }).click();
  await expect(page.getByText(/Preview · learner view/)).toBeVisible();
  await signOutViaDemo(page);

  await enterClassroomWithCode(page, "Amina");
  await expect(page.getByText("There’s no new story today.")).toBeVisible();
  await page.goto("/learn/stories/today");
  await expect(page.getByRole("heading", { name: "There’s no new story today." })).toBeVisible();
  await page.getByRole("link", { name: "Browse past stories" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Story archive" })).toBeVisible();
  await page.goto("/learn/stories/luqmans-advice");
  await expect(page.getByRole("heading", { name: "This story isn’t available" })).toBeVisible();
});
