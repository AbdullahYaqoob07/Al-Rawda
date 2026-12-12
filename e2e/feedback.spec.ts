import { test, expect } from "@playwright/test";
import { enterClassroomWithCode, signInTeacher, signOutViaDemo } from "./helpers";

test("assignment lifecycle: draft → submit → teacher feedback → student sees it → revision", async ({ page }) => {
  await enterClassroomWithCode(page, "Amina");
  await page.goto("/learn/assignments/as-ar-2");
  await expect(page.getByRole("heading", { level: 1, name: /Three sentences with/ })).toBeVisible();
  const box = page.getByLabel(/Your sentences/);
  await box.fill("هٰذَا كِتَابٌ");
  await expect(page.getByText("Draft saved")).toBeVisible();
  await page.reload();
  await expect(page.getByLabel(/Your sentences/)).toHaveValue("هٰذَا كِتَابٌ");

  // Unsaved changes prompt with Stay here focused
  await page.getByLabel(/Your sentences/).fill("هٰذَا كِتَابٌ\nهٰذَا بَابٌ\nهٰذَا بَيْتٌ كَبِيرٌ");
  await page.getByRole("link", { name: "← Back to lesson" }).click();
  const dlg = page.getByRole("alertdialog", { name: "Leave without saving?" });
  await expect(dlg).toBeVisible();
  await expect(dlg.getByRole("button", { name: "Stay here" })).toBeFocused();
  await dlg.getByRole("button", { name: "Stay here" }).click();

  await page.getByRole("button", { name: "Review and send" }).click();
  await expect(page.getByRole("heading", { name: "Check your work before sending" })).toBeVisible();
  await page.getByRole("button", { name: "Submit work" }).click();
  await expect(page.getByRole("heading", { name: "Sent to your teacher" })).toBeVisible();
  await expect(page.getByText(/Attempt 1 sent .* Your teacher will review this\./)).toBeVisible();
  await page.reload();
  await expect(page.getByRole("heading", { name: "Sent to your teacher" })).toBeVisible();
  await signOutViaDemo(page);

  // Teacher reviews
  await signInTeacher(page, "/teach/reviews");
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.getByRole("button", { name: /Amina/ }).click();
  await expect(page.getByRole("heading", { name: /Amina:/ })).toBeVisible();
  await page.getByRole("button", { name: "Send feedback" }).click();
  await expect(page.getByText(/Write one concrete next step/)).toBeVisible();
  await expect(page.getByText("Enter a mark out of 10.")).toBeVisible();
  await page.getByRole("group", { name: "Quick marks" }).getByRole("button", { name: "8", exact: true }).click();
  await expect(page.getByLabel(/Mark \(out of 10\)/)).toHaveValue("8");
  await page.getByLabel(/Feedback for the student/).fill("Lovely sentences. Next, add the word كَبِيرٌ after بَابٌ to describe the door.");
  await page.getByRole("button", { name: "Send feedback" }).click();
  await expect(page.getByText(/Feedback sent\. Amina can see it in the classroom/)).toBeVisible();
  await signOutViaDemo(page);

  // Student sees Feedback ready, opens it, badge clears, Try again creates attempt 2
  await enterClassroomWithCode(page, "Amina");
  const fb = page.getByRole("link", { name: /Feedback ready/ });
  await expect(fb).toBeVisible();
  await fb.click();
  await expect(page.getByRole("heading", { name: "Your teacher has one tip to practice" })).toBeVisible();
  await expect(page.getByText(/add the word كَبِيرٌ after بَابٌ/)).toBeVisible();
  await page.goto("/learn");
  await expect(page.getByRole("link", { name: /Feedback ready/ })).toHaveCount(0);
  // The review becomes a homework mark in the student's marks history
  await page.goto("/learn/grades?view=history");
  const markRow = page.getByRole("listitem").filter({ hasText: /add the word كَبِيرٌ after بَابٌ/ });
  await expect(markRow).toBeVisible();
  await expect(markRow).toContainText("8/10");
  await expect(markRow).toContainText("Homework");
  await page.goto("/learn/assignments/as-ar-2");
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByRole("heading", { name: "Attempt 2" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Attempt history" })).toBeVisible();
});

test("Qur’an reading task offers upload or in-class alternative when recording is unavailable", async ({ page }) => {
  await enterClassroomWithCode(page, "Amina");
  await page.goto("/learn/assignments/as-qu-2");
  await expect(page.getByText("Only your teacher can hear it.")).toBeVisible();
  await expect(page.getByText(/MP3, M4A, WAV, WebM or OGG, up to 10 MB/)).toBeVisible();
  await page.getByRole("button", { name: "I’ll read in class instead" }).click();
  await page.getByRole("button", { name: "Review and send" }).click();
  await page.getByRole("button", { name: "Submit work" }).click();
  await expect(page.getByRole("heading", { name: "Sent to your teacher" })).toBeVisible();
  await expect(page.getByText("Reading in class")).toBeVisible();
});
