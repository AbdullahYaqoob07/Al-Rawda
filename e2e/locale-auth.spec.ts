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
  await expect(tabs).toBeVisible();
  await page.getByRole("button", { name: "غيّر اللغة إلى English" }).click();
  await expect(page.locator("html")).toHaveAttribute("dir", "ltr");
  await expect(page.getByRole("navigation", { name: "Classroom tabs" })).toBeVisible();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Assalamu alaikum, Amina");
});

test("student sign-in and sign-out block the blurred page while the session request is pending", async ({ page }) => {
  const request: { release?: () => void } = {};
  let failRequest = false;
  function releaseRequest() {
    request.release?.();
    request.release = undefined;
  }
  // The live site reads its data from the server, so answer with the sample data.
  await page.goto("/demo");
  await expect.poll(() => page.evaluate(() => localStorage.getItem("alrawda:state"))).not.toBeNull();
  const data = JSON.parse((await page.evaluate(() => localStorage.getItem("alrawda:state")))!);
  await page.route("**/api/v1/state", (route) => route.fulfill({ json: { data } }));
  await page.route("**/api/v1/session", async (route) => {
    // Demo mode never calls the server to end a session, so answer as a server would.
    if (route.request().method() === "POST") return route.fulfill({ json: { data: "ABC234" } });
    if (route.request().method() !== "DELETE") return route.fulfill({ json: { data: { mode: "server", delivery: "smtp", user: null } } });
    await new Promise<void>((resolve) => { request.release = resolve; });
    await route.fulfill({ status: failRequest ? 503 : 204, headers: { "x-classroom-learner": "lr-amina" } });
  });

  await page.goto("/sign-in?role=student", { waitUntil: "domcontentloaded" });
  await page.getByLabel("Classroom code").fill("ABC-234");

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

test("password setup announces progress and opens the workspace", async ({ page }) => {
  await page.goto("/family/sign-in", { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("heading", { name: "Sign in", exact: true })).toBeVisible();
  await page.getByLabel("Your email").fill("parent@example.com");
  const setup = page.getByRole("button", { name: "Create account" });
  await setup.click();
  await page.getByLabel("Password", { exact: true }).fill("DemoOnly!");
  await page.getByLabel("Confirm password").fill("DemoOnly!");
  let releaseNavigation = () => {};
  const navigation = new Promise<void>((resolve) => { releaseNavigation = resolve; });
  await page.route(/\/family(?:\?|$)/, async (route) => {
    await navigation;
    await route.continue();
  });
  try {
    await setup.click();
    await expect(page.getByRole("dialog", { name: "Signing in…" })).toBeVisible();
  } finally {
    releaseNavigation();
  }
  await expect(page).toHaveURL(/\/family$/);
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("local family setup, OTP recovery and password login", async ({ page }) => {
  const address = "family@example.org";
  const oldPassword = "Example!";
  const replacement = "Changed!";
  await page.goto("/family/sign-in");
  const setup = page.getByRole("button", { name: "Create account" });
  await setup.click();
  await page.getByLabel("Your email").fill(address);
  await expect(page.getByLabel("Six-digit code")).toHaveCount(0);
  await page.getByLabel("Password", { exact: true }).fill(oldPassword);
  await page.getByLabel("Confirm password").fill(replacement);
  await setup.click();
  await expect(page.getByText("Passwords do not match.")).toBeVisible();
  await page.getByLabel("Confirm password").fill(oldPassword);
  await setup.click();
  await page.waitForURL("**/family");
  await page.context().clearCookies();
  await page.goto("/family/sign-in");
  await page.getByRole("button", { name: "Forgot password?" }).click();
  await page.getByLabel("Your email").fill(address);
  await page.getByRole("button", { name: "Send code" }).click();
  const code = await page.locator("aside strong[dir=ltr]").innerText();
  await page.getByLabel("Six-digit code").fill(code === "000000" ? "000001" : "000000");
  const verify = page.getByRole("button", { name: "Verify code" });
  await expect(page.locator('input[type=password]')).toHaveCount(0);
  await verify.click();
  await expect(page.getByText("Invalid or expired code. Request a new code and try again.")).toBeVisible();
  await expect(page.locator('input[type=password]')).toHaveCount(0);
  await page.getByLabel("Six-digit code").fill(code);
  await verify.click();
  const reset = page.getByRole("button", { name: "Reset password" });
  for (const weak of ["Short!", "nocapital!", "NoSpecial"]) {
    await page.getByLabel("New password").fill(weak);
    await page.getByLabel("Confirm password").fill(weak);
    await reset.click();
    await expect(page.getByRole("alert").filter({ hasText: "Use at least 8 characters" })).toBeVisible();
  }
  await page.getByLabel("New password").fill(replacement);
  await page.getByLabel("Confirm password").fill(replacement);
  await reset.click();
  await page.waitForURL("**/family");
  await page.context().clearCookies();
  await page.goto("/family/sign-in");
  await page.getByLabel("Your email").fill(address);
  const login = page.getByRole("button", { name: "Sign in", exact: true });
  await page.getByLabel("Password", { exact: true }).fill(oldPassword);
  await login.click();
  await expect(page.getByText("Incorrect email or password.")).toBeVisible();
  await page.getByLabel("Password", { exact: true }).fill(replacement);
  await login.click();
  await page.waitForURL("**/family");
});
