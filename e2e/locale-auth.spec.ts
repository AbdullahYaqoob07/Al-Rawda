import { expect, test } from "@playwright/test";

test("Arabic persists across public routes and can be changed at the bottom of the classroom", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: "Change language to العربية" }).click();
  await expect(page.locator("html")).toHaveAttribute("lang", "ar");
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("حصص مباشرة في العربية والقرآن للأطفال");

  await page.reload({ waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: "افتح القائمة" }).click();
  await page.getByRole("link", { name: "الدورات", exact: true }).first().click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("مادتان بتسجيل واحد");

  await page.goto("/sign-in?role=student", { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: /أصدر رمزًا لـ Amina/ }).click();
  await expect(page.getByRole("textbox")).toHaveValue(/^[A-Z0-9]{3}-[A-Z0-9]{3}$/);
  await page.getByRole("button", { name: "ادخل الفصل", exact: true }).click();
  await expect(page).toHaveURL(/\/learn$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("السلام عليكم، Amina");
  const tabs = page.getByRole("navigation", { name: "أقسام الفصل" });
  await tabs.getByRole("button", { name: "غيّر اللغة إلى English" }).click();
  await expect(page.locator("html")).toHaveAttribute("dir", "ltr");
  await expect(page.getByRole("navigation", { name: "Classroom tabs" })).toBeVisible();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Assalamu alaikum, Amina");
});

test("student sign-in and sign-out block the blurred page while the session request is pending", async ({ page }) => {
  await page.goto("/sign-in?role=student", { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: "Issue a code for Amina" }).click();
  await expect(page.getByLabel("Classroom code")).toHaveValue(/^[A-Z0-9]{3}-[A-Z0-9]{3}$/);

  const request: { release?: () => void } = {};
  let failRequest = false;
  function releaseRequest() {
    request.release?.();
    request.release = undefined;
  }
  await page.route("**/api/v1/session", async (route) => {
    if (route.request().method() !== "DELETE") return route.continue();
    await new Promise<void>((resolve) => { request.release = resolve; });
    await route.fulfill({ status: failRequest ? 503 : 204 });
  });

  async function checkOverlay(label: string) {
    const dialog = page.getByRole("dialog", { name: label });
    await expect(dialog).toBeVisible();
    expect(await dialog.evaluate((element) => getComputedStyle(element, "::backdrop").backdropFilter)).toBe("blur(6px)");
    await page.keyboard.press("Escape");
    await expect(dialog).toBeVisible();
  }

  try {
    await page.getByRole("button", { name: "Enter classroom", exact: true }).click();
    await expect.poll(() => !!request.release).toBe(true);
    await checkOverlay("Signing in…");
    releaseRequest();
    await expect(page).toHaveURL(/\/learn$/);
    await expect(page.getByRole("dialog")).toHaveCount(0);

    failRequest = true;
    await page.getByRole("button", { name: "Leave classroom" }).click();
    await expect.poll(() => !!request.release).toBe(true);
    await checkOverlay("Signing out…");
    releaseRequest();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(page.getByText(/You’re still signed in/)).toBeVisible();
    await expect(page).toHaveURL(/\/learn$/);

    failRequest = false;
    await page.getByRole("button", { name: "Try again" }).click();
    await expect.poll(() => !!request.release).toBe(true);
    await checkOverlay("Signing out…");
    releaseRequest();
    await expect(page).toHaveURL(/\/sign-in(?:\?|$)/);
    await expect(page.getByRole("dialog")).toHaveCount(0);
  } finally {
    releaseRequest();
  }
});

test("email-link sign-in announces progress and opens the workspace", async ({ page }) => {
  await page.goto("/sign-in?role=teacher", { waitUntil: "domcontentloaded" });
  await page.getByLabel("Work email").fill("teacher@alrawda.example");
  await page.getByRole("button", { name: "Send sign-in link" }).click();
  await expect(page.getByRole("dialog", { name: "Sending sign-in link…" })).toBeVisible();
  const openLink = page.getByRole("button", { name: "Open sign-in link (demo)" });
  await expect(openLink).toBeVisible();
  let releaseNavigation = () => {};
  const navigation = new Promise<void>((resolve) => { releaseNavigation = resolve; });
  await page.route(/\/teach(?:\?|$)/, async (route) => {
    await navigation;
    await route.continue();
  });
  try {
    await openLink.click();
    await expect(page.getByRole("dialog", { name: "Signing in…" })).toBeVisible();
  } finally {
    releaseNavigation();
  }
  await expect(page).toHaveURL(/\/teach$/);
  await expect(page.getByRole("dialog")).toHaveCount(0);
});
