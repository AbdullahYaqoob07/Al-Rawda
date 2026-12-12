import { test, expect, type Page } from "@playwright/test";
import { enterClassroomWithCode } from "./helpers";

async function choose(page: Page, name: RegExp | string) {
  await page.locator("label", { has: page.getByRole("radio", { name }) }).click();
}

test("Arabic practice: resume, hints vs independent recall, refresh, completion", async ({ page }) => {
  await enterClassroomWithCode(page, "Amina");
  // Primary action resumes the unfinished practice with its title
  const primary = page.locator("section[aria-labelledby='primary-h']");
  await expect(primary).toContainText("Continue Arabic");
  await expect(primary).toContainText("This is a book");
  await primary.getByRole("link", { name: "Continue practice" }).click();
  await expect(page.getByText("Question 2 of 5", { exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { level: 1, name: "Which word matches the picture?" })).toBeFocused();

  // Check disabled until a choice; hint disabled until the learner starts
  await expect(page.getByRole("button", { name: "Check answer" })).toBeDisabled();
  await expect(page.getByRole("button", { name: "Reveal a hint" })).toBeDisabled();

  // Q2: wrong first, then retry → correct but not independent
  await choose(page, /bābun/);
  await page.getByRole("button", { name: "Check answer" }).click();
  await expect(page.getByText(/Not quite, and that’s okay/)).toBeVisible();
  await page.getByRole("button", { name: "Try again" }).click();
  await choose(page, /qalamun/);
  await page.getByRole("button", { name: "Check answer" }).click();
  await expect(page.getByText(/Correct! قَلَمٌ/)).toBeVisible();
  await page.getByRole("button", { name: "Next question" }).click();

  // Q3: listen and match — audio fallback is usable, hint used
  await expect(page.getByText("Question 3 of 5", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Play word" }).click();
  // Headless Chromium has no voices: the text fallback must name the word
  await expect(page.getByRole("radio", { name: "Door" })).toBeVisible();
  await page.getByRole("button", { name: "Reveal a hint" }).click();
  await expect(page.getByText("You open it to come inside.")).toBeVisible();
  await choose(page, "Door");

  // Refresh keeps the selection and the hint
  await page.reload();
  await expect(page.getByText("Question 3 of 5", { exact: true })).toBeVisible();
  await expect(page.getByRole("radio", { name: "Door" })).toBeChecked();
  await expect(page.getByText("You open it to come inside.")).toBeVisible();
  await page.getByRole("button", { name: "Check answer" }).click();
  await expect(page.getByText("(with a hint)")).toBeVisible();
  await page.getByRole("button", { name: "Next question" }).click();

  // Q4 independent; hint from previous question is not shown
  await expect(page.getByText("Question 4 of 5", { exact: true })).toBeVisible();
  await expect(page.getByText(/^Hint:/)).toHaveCount(0);
  await choose(page, /baytun/);
  await page.getByRole("button", { name: "Check answer" }).click();
  await expect(page.getByText(/Correct! بَيْتٌ/)).toBeVisible();
  await page.getByRole("button", { name: "Next question" }).click();

  // Q5 phrase builder with keyboard-equivalent controls
  await expect(page.getByText("Question 5 of 5", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Add kitābun (book)" }).click();
  await page.getByRole("button", { name: "Add hādhā (this is)" }).click();
  await page.getByRole("button", { name: "Move hādhā earlier" }).click();
  await page.getByRole("button", { name: "Add kabīrun (big)" }).click();
  await page.reload(); // sequence restored after refresh
  await expect(page.getByRole("button", { name: /Remove hādhā, word 1/ })).toBeVisible();
  await page.getByRole("button", { name: "Check answer" }).click();
  await expect(page.getByText(/Correct!/)).toBeVisible();
  await page.getByRole("button", { name: "Finish" }).click();

  await expect(page.getByRole("heading", { name: "Practice complete" })).toBeFocused();
  // q1 (fixture), q4, q5 first-try without hint → 3 independent; q3 hint; q2 second try
  const summary = page.getByRole("list").filter({ hasText: "remembered on your own" });
  await expect(summary.getByRole("listitem").nth(0)).toHaveText(/^3\s*remembered on your own$/);
  await expect(summary.getByRole("listitem").nth(1)).toHaveText(/^1\s*with a hint$/);
  await expect(summary.getByRole("listitem").nth(2)).toHaveText(/^1\s*after another try$/);
  await page.getByRole("button", { name: "Review answers" }).click();
  await expect(page.getByText("Correct with a hint")).toBeVisible();
  await page.getByRole("button", { name: "Back to summary" }).click();

  // Progress keeps hint-assisted words out of the independent count
  await page.goto("/learn/progress");
  // fixture: shams, qitta, kitab independent (3) + bayt, hadha now → 5 independent; qamar, qalam, bab not
  await expect(page.locator("section[aria-labelledby='ar-h']")).toContainText("8 words practiced");
  await expect(page.locator("section[aria-labelledby='ar-h']")).toContainText("5 remembered on your own");
});

test("failed save keeps the selected answer and offers Retry", async ({ page }) => {
  await enterClassroomWithCode(page, "Amina");
  await page.goto("/demo");
  await page.getByRole("button", { name: "Make the next save fail" }).click();
  await page.goto("/learn/practice/pr-ar-2");
  await choose(page, /qalamun/);
  await page.getByRole("button", { name: "Check answer" }).click();
  await expect(page.getByText("That didn’t go through. Your changes are still here. Try again.")).toBeVisible();
  await expect(page.getByRole("radio", { name: /qalamun/ })).toBeChecked();
  await page.getByRole("button", { name: "Retry" }).click();
  await expect(page.getByText(/Correct! قَلَمٌ/)).toBeVisible();
});
