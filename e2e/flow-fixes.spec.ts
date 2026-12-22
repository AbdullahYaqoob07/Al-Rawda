import { expect, test } from "@playwright/test";
import { enterClassroomWithCode, noHorizontalOverflow, signInFamily, signInTeacher } from "./helpers";

test("teachers only sign in: no account creation, from any door", async ({ page }) => {
  await page.goto("/sign-in");
  await page.getByRole("link", { name: "Go to teacher sign-in" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Teacher sign-in" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Create account" })).toHaveCount(0);

  // The family form can't create one for a teacher address either.
  await page.goto("/family/sign-in");
  await page.getByRole("button", { name: "Create account" }).click();
  await page.getByLabel("Your email").fill("teacher@alrawda.example");
  await page.getByLabel("Password", { exact: true }).fill("DemoOnly!");
  await page.getByLabel("Confirm password").fill("DemoOnly!");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByText("An account can’t be created with this email.")).toBeVisible();
  await expect(page).toHaveURL(/\/family\/sign-in/);
});

test("enrolling another child keeps the first draft, and Back stays in the wizard", async ({ page }) => {
  await signInFamily(page, "two.children@example.net", "/family/enroll");
  await page.getByLabel(/first name or nickname/).fill("Sami");
  await page.getByLabel(/Age band/).selectOption("8-9");
  await page.getByRole("button", { name: "Save and continue" }).click();
  await expect(page.getByRole("heading", { level: 1, name: /Step 2 of 3/ })).toBeVisible();

  await page.goBack();
  await expect(page.getByRole("heading", { level: 1, name: /Step 1 of 3/ })).toBeVisible();
  await expect(page.getByLabel(/Display name|first name/)).toHaveValue("Sami");

  await page.goto("/family/enroll");
  await page.getByLabel(/first name or nickname/).fill("Layla");
  await page.getByLabel(/Age band/).selectOption("10-12");
  await page.getByRole("button", { name: "Save and continue" }).click();
  await expect(page.getByRole("heading", { level: 1, name: /Step 2 of 3/ })).toBeVisible();
  const names = await page.evaluate(() => {
    const s = JSON.parse(localStorage.getItem("alrawda:state")!);
    return s.enrollments.map((e: { learnerId: string }) => s.learners.find((l: { id: string }) => l.id === e.learnerId)?.displayName);
  });
  expect(names).toEqual(expect.arrayContaining(["Sami", "Layla"]));
});

test("unsent messages stay with their conversation", async ({ page }) => {
  await signInTeacher(page, "/teach/messages");
  const list = page.getByRole("navigation", { name: "Conversations" }).getByRole("button");
  const first = list.filter({ hasText: "Khadija Rahman" });
  const box = page.getByRole("textbox", { name: "Message" });
  await first.click();
  await expect(page).toHaveURL(/enrollment=/);
  await box.fill("Half a thought");
  await list.filter({ hasText: "Maryam Hassan" }).first().click();
  await expect(box).toHaveValue("");
  await first.click();
  await expect(box).toHaveValue("Half a thought");
});

test("the lesson editor warns before unsaved edits are lost", async ({ page }) => {
  await signInTeacher(page, "/teach/lessons");
  await page.locator('main a[href^="/teach/lessons/"]:not([href$="/new"]):not([href$="/preview"])').first().click();
  const title = page.getByLabel(/^Title/);
  await expect(title).toBeVisible();
  const editor = page.url();
  await title.fill("An edited title");
  await page.getByRole("link", { name: /Preview/ }).first().click();
  const ask = page.getByRole("alertdialog", { name: "Leave without saving?" });
  await expect(ask).toBeVisible();
  await ask.getByRole("button", { name: "Stay here" }).click();
  await expect(title).toHaveValue("An edited title");
  expect(page.url()).toBe(editor);

  for (const width of [320, 390, 1024, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    expect(await noHorizontalOverflow(page), `overflow at ${width}`).toBeLessThanOrEqual(0);
  }
});

test("Save and exit keeps a chosen recording", async ({ page }) => {
  await enterClassroomWithCode(page, "Amina");
  await page.goto("/learn/quran");
  const href = await page.evaluate(() => {
    const s = JSON.parse(localStorage.getItem("alrawda:state")!);
    return `/learn/assignments/${s.assignments.find((a: { track: string }) => a.track === "quran").id}`;
  });
  await page.goto(href);
  await page.locator("#rec-upload").setInputFiles({ name: "my-reading.mp3", mimeType: "audio/mpeg", buffer: Buffer.alloc(4096) });
  await expect(page.getByText("my-reading.mp3")).toBeVisible();
  await page.getByRole("button", { name: /Save and exit/ }).click();
  await expect(page).not.toHaveURL(/assignments/);
  await page.goto(href);
  await expect(page.getByText("my-reading.mp3")).toBeVisible();
});
