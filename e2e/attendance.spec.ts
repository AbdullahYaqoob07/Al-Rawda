import { test, expect } from "@playwright/test";
import { enterClassroomWithCode, signInTeacher, signOutViaDemo } from "./helpers";

test("teacher takes the register; the student sees it on their schedule", async ({ page }) => {
  await signInTeacher(page, "/teach/attendance");
  await page.setViewportSize({ width: 1440, height: 900 });
  await expect(page.getByRole("heading", { level: 1, name: "Attendance" })).toBeVisible();

  // The latest class opens by default with its saved register.
  await expect(page.getByText(/Register taken by/)).toBeVisible();
  const amina = page.getByRole("radiogroup", { name: "Amina" });
  await expect(amina.getByRole("radio", { name: "Present" })).toBeChecked();

  await amina.getByText("Late", { exact: true }).click();
  await page.getByLabel("Minutes late, Amina").fill("6");
  await page.getByLabel("Note for Amina").fill("Joined after the opening recitation.");
  await expect(page.getByText("Unsaved changes")).toBeVisible();
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText("Register saved for 2 students.")).toBeVisible();
  await expect(page.getByText("All changes saved")).toBeVisible();

  // Overview reflects it, with a key for the letters.
  await page.getByRole("tab", { name: "Overview" }).click();
  await expect(page).toHaveURL(/view=overview/);
  const row = page.getByRole("row", { name: /Amina/ });
  await expect(row).toContainText("Late, 6 minutes");
  await expect(page.getByLabel("Key")).toContainText("Excused");
  await signOutViaDemo(page);

  await enterClassroomWithCode(page, "Amina");
  await page.goto("/learn/schedule");
  const att = page.locator("section[aria-labelledby='att-h']");
  await expect(att).toContainText(/You attended \d+ of \d+ classes/);
  await expect(att).toContainText("Late, 6 min");
});
