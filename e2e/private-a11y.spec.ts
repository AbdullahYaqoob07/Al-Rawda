import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { enterClassroomWithCode, noHorizontalOverflow, settleAnimations, signInFamily, signInTeacher } from "./helpers";

const WIDTHS = [320, 390, 768, 1440];

async function checkPages(page: Page, paths: string[], heading = true) {
  for (const width of WIDTHS) {
    await page.setViewportSize({ width, height: 900 });
    for (const path of paths) {
      await page.goto(path);
      if (heading) await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
      expect(await noHorizontalOverflow(page), `${path} @ ${width}px`).toBeLessThanOrEqual(0);
    }
  }
}

async function axe(page: Page, paths: string[]) {
  for (const path of paths) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
    await settleAnimations(page);
    const res = await new AxeBuilder({ page }).analyze();
    const bad = res.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
    expect(bad.map((v) => `${path}: ${v.id} (${v.nodes.length})`)).toEqual([]);
  }
}

const LEARN = [
  "/learn",
  "/learn/arabic",
  "/learn/quran",
  "/learn/progress",
  "/learn/schedule",
  "/learn/grades",
  "/learn/grades?view=history",
  "/learn/materials",
  "/learn/stories",
  "/learn/stories/today",
  "/learn/lessons/ar-2",
  "/learn/practice/pr-ar-2",
  "/learn/assignments/as-ar-2",
];
const TEACH = [
  "/teach",
  "/teach/cohorts",
  "/teach/cohorts/cohort-a",
  "/teach/cohorts/cohort-a?tab=gradebook",
  "/teach/cohorts/cohort-a/learners/lr-amina",
  "/teach/attendance",
  "/teach/attendance?view=overview",
  "/teach/enrollments",
  "/teach/messages",
  "/teach/messages?enrollment=enr-idris",
  "/teach/materials",
  "/teach/lessons",
  "/teach/lessons/ar-4",
  "/teach/lessons/ar-2/activity",
  "/teach/stories",
  "/teach/reviews",
];
const FAMILY = ["/family", "/family/enroll", "/family/schedule", "/family/grades", "/family/attendance", "/family/messages", "/family/messages?enrollment=enr-idris", "/family/settings"];

test("lesson sections, vocabulary review and saved practice", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => {
    window.speechSynthesis.getVoices = () => [];
  });
  await enterClassroomWithCode(page, "Amina");
  await page.goto("/learn/lessons/ar-2");

  await expect(page.getByRole("navigation", { name: "Lesson outline" })).toHaveCount(0);
  await page.goto("/learn/lessons/ar-2#materials");
  await expect(page.getByRole("heading", { name: "Materials" })).toBeFocused();

  await page.getByRole("button", { name: "Hide meanings" }).click();
  const meaning = page.getByRole("button", { name: /meaning of kitābun/ });
  await expect(meaning).toHaveText(/Reveal/);
  await meaning.click();
  await expect(meaning).toBeFocused();
  await expect(meaning).toHaveText(/book/);
  await page.getByRole("button", { name: "Listen to kitābun" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Arabic audio is unavailable" })).toBeVisible();
  await page.getByRole("button", { name: "Show all meanings" }).click();
  await expect(page.getByText("book", { exact: true })).toBeVisible();

  await axe(page, ["/learn/lessons/ar-2#activity"]);
  await expect(page.getByRole("heading", { name: "Practice", exact: true })).toBeFocused();
  await expect(page.getByRole("progressbar", { name: "Practice progress" })).toHaveAttribute("value", "1");
  await expect(page.getByText("Question 2 of 5", { exact: true })).toBeVisible();
  await page.getByRole("region", { name: "Practice", exact: true }).getByRole("link", { name: "Continue practice" }).click();
  await expect(page).toHaveURL(/\/learn\/practice\/pr-ar-2/);
});

test("classroom: no overflow at 4 widths, child targets ≥ 48px, RTL Arabic, axe", async ({ page }) => {
  test.slow(); // sweeps every classroom page at four widths
  await enterClassroomWithCode(page, "Amina");
  await checkPages(page, LEARN);

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/learn");
  const tabs = page.getByRole("navigation", { name: "Classroom tabs" }).getByRole("link");
  expect(await tabs.count()).toBeGreaterThanOrEqual(4);
  for (const box of await Promise.all((await tabs.all()).map((t) => t.boundingBox()))) {
    expect(box!.height).toBeGreaterThanOrEqual(48);
    expect(box!.width).toBeGreaterThanOrEqual(48);
  }
  await page.goto("/learn/practice/pr-ar-2");
  for (const r of await page.locator("label:has(input[type=radio])").all()) {
    expect((await r.boundingBox())!.height).toBeGreaterThanOrEqual(48);
  }
  const ar = page.locator("[lang=ar]").first();
  await expect(ar).toHaveAttribute("dir", "rtl");

  await page.setViewportSize({ width: 1440, height: 900 });
  await axe(page, LEARN);
});

test("teacher and family workspaces: no overflow at 4 widths, axe", async ({ page }) => {
  test.slow(); // sweeps every workspace page at four widths
  await signInTeacher(page);
  await checkPages(page, TEACH);
  await page.setViewportSize({ width: 1440, height: 900 });
  await axe(page, TEACH);

  await page.goto("/demo");
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await signInFamily(page);
  await checkPages(page, FAMILY);
  await page.setViewportSize({ width: 1440, height: 900 });
  await axe(page, FAMILY);
});

test("keyboard: classroom skip link and visible focus on first control", async ({ page }) => {
  await enterClassroomWithCode(page, "Amina");
  // After in-app navigation focus is moved to the page heading; test a fresh load.
  await page.reload();
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await page.keyboard.press("Tab");
  const skip = page.getByRole("link", { name: "Skip to main content" });
  await expect(skip).toBeFocused();
  await page.keyboard.press("Enter");
  await page.keyboard.press("Tab");
  const outline = await page.evaluate(() => {
    const el = document.activeElement as HTMLElement;
    const cs = getComputedStyle(el);
    return { inMain: !!el.closest("main"), outline: cs.outlineStyle, shadow: cs.boxShadow };
  });
  expect(outline.inMain).toBe(true);
  expect(outline.outline !== "none" || outline.shadow !== "none").toBe(true);
});
