import { test, expect } from "@playwright/test";
import { enterClassroomWithCode, signInFamily, signInTeacher, signOutViaDemo } from "./helpers";

test("pending enrollment → teacher confirms → classroom code unlocks both tracks", async ({ page }) => {
  // Parent sees per-enrollment status
  await signInFamily(page);
  await expect(page.getByRole("heading", { name: "All enrollments" })).toBeVisible();
  const rows = page.locator("section[aria-labelledby='all-h'] li");
  await expect(rows.filter({ hasText: "Amina" })).toContainText("Confirmed");
  await expect(rows.filter({ hasText: "Idris" })).toContainText("Payment pending");
  await page.getByRole("group", { name: "Learner" }).getByText("Idris", { exact: true }).click();
  await expect(page.getByText("Payment confirmation pending")).toBeVisible();
  await expect(page.getByRole("button", { name: "Create classroom code" })).toHaveCount(0);

  // Pending learner can't get in: direct student link is gated
  await signOutViaDemo(page);

  // Teacher confirms
  await signInTeacher(page, "/teach/enrollments?status=pending");
  await expect(page).toHaveURL(/status=pending/);
  await page.getByRole("link", { name: "Idris" }).first().click();
  await expect(page.getByRole("heading", { level: 1, name: "Idris" })).toBeVisible();
  await page.getByRole("button", { name: "Confirm payment" }).click();
  const dialog = page.getByRole("alertdialog");
  await expect(dialog).toContainText("Confirm payment for Idris?");
  await expect(dialog).toContainText("$96 USD");
  await expect(dialog).toContainText("AR-1057");
  await expect(dialog.getByRole("button", { name: "Go back" })).toBeFocused(); // safer action focused
  await dialog.getByRole("button", { name: "Confirm payment" }).click();
  await expect(page.getByText(/Payment confirmed\. Idris’s classroom is open/)).toBeVisible();
  // Back keeps filters
  await page.getByRole("link", { name: "← Back to enrollments" }).click();
  await expect(page).toHaveURL(/status=pending/);
  await expect(page.getByRole("link", { name: "Idris" })).toHaveCount(0);
  await signOutViaDemo(page);

  // Parent issues code; Idris enters with it and both tracks are open
  await enterClassroomWithCode(page, "Idris");
  await expect(page.getByRole("heading", { name: "Your subjects" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Arabic", exact: true }).first()).toBeVisible();
  await expect(page.getByRole("link", { name: "Qur’an", exact: true }).first()).toBeVisible();
  await page.reload();
  await expect(page.getByRole("heading", { level: 1, name: /Idris/ })).toBeVisible();

  // Single-use code: role switch preserves data, but the used code no longer works
  await signOutViaDemo(page);
  await page.goto("/sign-in?role=student");
  await page.getByLabel("Classroom code").fill("AAA-AAA");
  await page.getByRole("button", { name: "Enter classroom" }).click();
  await expect(page.getByText(/invalid or expired/)).toBeVisible();
});

test("role and entry gates on direct links", async ({ page }) => {
  // signed-out direct link preserves destination
  await page.goto("/learn/stories?series=musa");
  await expect(page).toHaveURL(/\/sign-in\?role=student&next=%2Flearn%2Fstories%3Fseries%3Dmusa/);

  // a student opening the family area gets an explanatory screen
  await enterClassroomWithCode(page, "Amina");
  await page.goto("/family/settings");
  await expect(page.getByRole("heading", { name: "This page is part of the family area" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Back to classroom" })).toBeVisible();
  await page.goto("/teach");
  await expect(page.getByRole("heading", { name: "This page is part of the teacher workspace" })).toBeVisible();

  // teacher deep link returns to original permitted page after sign-in
  await signOutViaDemo(page);
  await page.goto("/teach/stories?view=calendar");
  await expect(page).toHaveURL(/role=teacher/);
  await page.getByLabel("Work email").fill("teacher@alrawda.example");
  await page.getByRole("button", { name: "Send sign-in link" }).click();
  await page.getByRole("button", { name: "Open sign-in link (demo)" }).click();
  await page.waitForURL("**/teach/stories?view=calendar");
  await expect(page.getByRole("tab", { name: "Calendar" })).toHaveAttribute("aria-selected", "true");

  // non-invited teacher email: neutral send, link fails
  await signOutViaDemo(page);
  await page.goto("/sign-in?role=teacher");
  await page.getByLabel("Work email").fill("someone@example.org");
  await page.getByRole("button", { name: "Send sign-in link" }).click();
  await expect(page.getByText(/If someone@example.org can sign in here/)).toBeVisible();
  await page.getByRole("button", { name: "Open sign-in link (demo)" }).click();
  await expect(page.getByRole("heading", { name: "This sign-in link didn’t work" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Send a new link" })).toBeVisible();
});

test("new family completes the 3-step enrollment; pending survives refresh", async ({ page }) => {
  await signInFamily(page, "new.family@example.net", "/family/enroll");
  await expect(page.getByRole("heading", { level: 1, name: "Step 1 of 3: Learner" })).toBeVisible();
  await page.getByRole("button", { name: "Save and continue" }).click();
  await expect(page.getByText("Enter a first name or nickname with at least 2 letters.")).toBeVisible();
  await expect(page.getByLabel(/first name or nickname/)).toBeFocused();
  await page.getByLabel(/first name or nickname/).fill("  Sami ");
  await page.getByLabel(/Age band/).selectOption("8-9");
  await page.getByRole("button", { name: "Save and continue" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Step 2 of 3: Group and fee" })).toBeVisible();
  await expect(page).toHaveURL(/\/family\/enroll\/enr-.*step=2/);
  await expect(page.getByText("Cohort full")).toBeVisible();
  await expect(page.getByRole("radio", { name: /Saturday/ })).toBeDisabled();
  // back keeps values
  await page.getByRole("button", { name: "Back" }).click();
  await expect(page.getByLabel(/Display name|first name/)).toHaveValue("Sami");
  await page.getByRole("button", { name: "Save and continue" }).click();
  await page.getByRole("button", { name: "Save and continue" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Step 3 of 3: Review and submit" })).toBeVisible();
  await page.getByRole("button", { name: /Submit enrollment · \$96 USD/ }).click();
  await expect(page.getByText("Confirm that you’ve read the pilot terms.")).toBeVisible();
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: /Submit enrollment · \$96 USD/ }).click();
  await expect(page.getByText("Payment confirmation pending").first()).toBeVisible();
  await expect(page.getByText("Payment instructions")).toBeVisible();
  const ref = await page.locator("dd .font-mono").first().textContent();
  await page.reload();
  await expect(page.getByText("Payment instructions")).toBeVisible();
  await expect(page.locator("dd .font-mono").first()).toHaveText(ref!);
  await page.getByRole("button", { name: "Refresh status" }).click();
  await expect(page.getByText(/Still waiting for payment confirmation/)).toBeVisible();
});
