import { expect, type Page } from "@playwright/test";

export const TEACHER = "teacher@alrawda.example";
export const PARENT = "parent@example.com";

export const TEST_PASSWORD = "DemoOnly!";
export async function enterPassword(page: Page, role: "teacher" | "family", email: string) {
  const exists = await page.evaluate((key) => !!JSON.parse(localStorage.getItem("alrawda:state") || "{}").demo?.passwords?.[key], role + ":" + email);
  // Teachers can't create an account: they set a first password through recovery.
  if (!exists && role === "teacher") {
    await page.getByRole("button", { name: "Forgot password?" }).click();
    await page.getByRole("button", { name: "Send code" }).click();
    await page.getByLabel("Six-digit code").fill(await page.locator("aside strong[dir=ltr]").innerText());
    await page.getByRole("button", { name: "Verify code" }).click();
    await page.getByLabel("New password").fill(TEST_PASSWORD);
    await page.getByLabel("Confirm password").fill(TEST_PASSWORD);
    await page.getByRole("button", { name: "Reset password" }).click();
    return;
  }
  if (!exists) await page.getByRole("button", { name: "Create account" }).click();
  await page.getByLabel("Password", { exact: true }).fill(TEST_PASSWORD);
  if (!exists) await page.getByLabel("Confirm password").fill(TEST_PASSWORD);
  await page.getByRole("button", { name: exists ? "Sign in" : "Create account", exact: true }).click();
}

export async function signInTeacher(page: Page, next?: string) {
  await page.goto(`/family/sign-in${next ? `?next=${encodeURIComponent(next)}` : ""}`);
  await page.getByLabel("Your email").fill(TEACHER);
  await enterPassword(page, "teacher", TEACHER);
  await page.waitForURL(next ? `**${next.split("?")[0]}**` : "**/teach");
}

export async function signInFamily(page: Page, email = PARENT, next?: string) {
  await page.goto(`/family/sign-in${next ? `?next=${encodeURIComponent(next)}` : ""}`);
  await page.getByLabel("Your email").fill(email);
  await enterPassword(page, "family", email);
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
