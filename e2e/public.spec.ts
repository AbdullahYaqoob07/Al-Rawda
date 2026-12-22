import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { noHorizontalOverflow, settleAnimations } from "./helpers";

test("homepage hero, courses and navigation", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(/Live Arabic and Qur’an classes for children/);
  await expect(page.getByText(/Small groups with one teacher on Google Meet/)).toBeVisible();
  await expect(page.getByRole("img", { name: /takes notes during an online lesson/ })).toBeVisible();
  const nav = page.getByRole("navigation", { name: "Main" });
  await expect(nav.getByRole("link", { name: "Courses" })).toBeVisible();
  await expect(nav.getByRole("link", { name: "How it works" })).toBeVisible();
  await expect(nav.getByRole("link", { name: "Sign in" })).toBeVisible();
  await page.getByRole("link", { name: "View courses" }).click();
  await expect(page).toHaveURL(/#courses$/);
  await expect(page.getByRole("heading", { name: "Two subjects, one enrollment" })).toBeVisible();
  await page.locator("#courses").getByRole("link", { name: "Arabic", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Arabic" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Enroll your child" }).first()).toHaveAttribute("href", "/family/sign-in?next=/family/enroll");
  await page.goto("/courses/quran");
  await expect(page.getByRole("heading", { name: /Sample story: Sulayman and the ant/ })).toBeVisible();
  await page.goto("/how-it-works");
  await expect(page.getByRole("heading", { level: 1, name: "How Al Rawda works" })).toBeVisible();
});

test("sign-in offers parent and student cards, with a teacher link below and a family link in Student", async ({ page }) => {
  await page.goto("/sign-in");
  const cards = page.locator("main ul li a");
  await expect(cards).toHaveCount(2);
  await expect(cards.nth(0)).toContainText("Parent");
  await expect(page.getByRole("link", { name: "Go to teacher sign-in" })).toHaveAttribute("href", "/family/sign-in?role=teacher");
  await expect(cards.nth(1)).toContainText("Student");
  await cards.nth(1).click();
  await expect(page.getByLabel("Classroom code")).toBeVisible();
  await expect(page.locator("#main").getByRole("link", { name: "Manage family enrollment" })).toHaveAttribute("href", "/family/sign-in");
  await expect(page.getByRole("link", { name: "Back to role selection" })).toBeVisible();
  // invalid code -> neutral recovery copy, value kept
  await page.getByLabel("Classroom code").fill("ZZZ-999");
  await page.getByRole("button", { name: "Enter classroom" }).click();
  await expect(page.getByText("This classroom code is invalid or expired. Ask your parent or guardian for a new code.")).toBeVisible();
  await expect(page.getByLabel("Classroom code")).toHaveValue("ZZZ-999");
});

test("keyboard: skip link is first and moves focus to main; mobile menu returns focus", async ({ page }) => {
  await page.goto("/");
  await page.keyboard.press("Tab");
  const skip = page.getByRole("link", { name: "Skip to main content" });
  await expect(skip).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.locator("#main")).toBeFocused();

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const trigger = page.getByRole("button", { name: "Open menu" });
  await trigger.click();
  await expect(page.getByRole("dialog", { name: "Menu" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(trigger).toBeFocused();
});

test("no horizontal overflow on public pages at 320/390/768/1440", async ({ page }) => {
  for (const w of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width: w, height: 900 });
    for (const p of ["/", "/courses", "/courses/arabic", "/courses/quran", "/how-it-works", "/sign-in", "/sign-in?role=student", "/family/sign-in", "/demo"]) {
      await page.goto(p);
      expect(await noHorizontalOverflow(page), `${p} @ ${w}`).toBeLessThanOrEqual(0);
    }
  }
});

test("axe: no serious or critical issues on public pages", async ({ page }) => {
  for (const p of ["/", "/courses", "/courses/arabic", "/courses/quran", "/how-it-works", "/sign-in", "/sign-in?role=teacher", "/family/sign-in"]) {
    await page.goto(p);
    await settleAnimations(page);
    const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze();
    const bad = r.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
    expect(bad.map((v) => `${p}: ${v.id} ${v.nodes.map((n) => n.target.join(" ")).slice(0, 3).join(", ")}`)).toEqual([]);
  }
});

test("reduced motion is honored", async ({ browser }) => {
  const ctx = await browser.newContext({ reducedMotion: "reduce" });
  const page = await ctx.newPage();
  await page.goto("/");
  const dur = await page.evaluate(() => {
    const el = document.createElement("div");
    el.className = "fade-in";
    document.body.appendChild(el);
    return getComputedStyle(el).animationDuration;
  });
  expect(["0.001s", "1e-03s"]).toContain(dur);
  await ctx.close();
});
