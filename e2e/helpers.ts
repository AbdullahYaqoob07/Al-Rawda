import { expect, type Page } from "@playwright/test";

export const TEACHER = "teacher@alrawda.example";
export const PARENT = "parent@example.com";

export async function signInTeacher(page: Page, next?: string) {
  await page.goto(`/sign-in?role=teacher${next ? `&next=${encodeURIComponent(next)}` : ""}`);
  await page.getByLabel("Work email").fill(TEACHER);
  await page.getByRole("button", { name: "Send sign-in link" }).click();
  await expect(page.getByRole("heading", { name: "Check your email" })).toBeVisible();
  await page.getByRole("button", { name: "Open sign-in link (demo)" }).click();
  await page.waitForURL(next ? `**${next.split("?")[0]}**` : "**/teach");
}

export async function signInFamily(page: Page, email = PARENT, next?: string) {
  await page.goto(`/family/sign-in${next ? `?next=${encodeURIComponent(next)}` : ""}`);
  await page.getByLabel("Your email").fill(email);
  await page.getByRole("button", { name: "Email me a sign-in link" }).click();
  await page.getByRole("button", { name: "Open sign-in link (demo)" }).click();
  await page.waitForURL(next ? `**${next}**` : "**/family");
}

export async function signOutViaDemo(page: Page) {
  await page.goto("/demo");
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await expect(page.getByText("signed out", { exact: true })).toBeVisible();
}

/** Parent issues a code from the family area, then the learner signs in with it. */
export async function enterClassroomWithCode(page: Page, learner: string) {
  await signInFamily(page);
  const switcher = page.getByRole("group", { name: "Learner" });
  if (await switcher.isVisible()) await switcher.getByText(learner, { exact: true }).click();
  await page.getByRole("button", { name: /Create classroom code|Make a new code/ }).click();
  const codeEl = page.locator("p.font-mono").first();
  await expect(codeEl).toHaveText(/^[A-Z0-9]{3}-[A-Z0-9]{3}$/);
  const code = (await codeEl.textContent())!.trim();
  await signOutViaDemo(page);
  await page.goto("/sign-in?role=student");
  await page.getByLabel("Classroom code").fill(code.toLowerCase().replace("-", " "));
  await page.getByRole("button", { name: "Enter classroom" }).click();
  await page.waitForURL("**/learn");
  await expect(page.getByRole("heading", { level: 1, name: new RegExp(learner) })).toBeVisible();
  return code;
}

export async function noHorizontalOverflow(page: Page) {
  return page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
}

/**
 * Waits for entrance animations (fades, staggers) to finish so axe measures final colors.
 * Infinite loops and view-transition pseudo-elements (torn down with the transition) are skipped,
 * and the wait is capped so a stray animation can't hang a test.
 */
export async function settleAnimations(page: Page, capMs = 3000) {
  await page.evaluate(
    (cap) =>
      Promise.race([
        Promise.all(
          document
            .getAnimations()
            .filter((a) => a.effect?.getTiming().iterations !== Infinity)
            // Scroll-driven animations (hero depth) follow the scroll position and never finish on their own.
            .filter((a) => a.timeline === document.timeline)
            .filter((a) => !((a.effect as KeyframeEffect | null)?.pseudoElement ?? "").startsWith("::view-transition"))
            .map((a) => a.finished.catch(() => undefined)),
        ),
        new Promise((resolve) => setTimeout(resolve, cap)),
      ]),
    capMs,
  );
}
