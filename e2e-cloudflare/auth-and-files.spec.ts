import { execFileSync } from "node:child_process";
import fs from "node:fs";
import { expect, request as playwrightRequest, test, type APIRequestContext, type Page } from "@playwright/test";

/**
 * Runs against `npm run preview` (local workerd with simulated D1 and R2, AUTH_EMAIL_DELIVERY=log).
 * See playwright.cloudflare.config.ts. Every run uses fresh email addresses, so it can be repeated.
 */
const LOG = process.env.CF_PREVIEW_LOG;
const TEACHER = "teacher@alrawda.example"; // seeded by `npm run db:seed:local`
/** The temporary trusted origin from .dev.vars.example (BETTER_AUTH_TRUSTED_ORIGINS). */
const TEMP_ORIGIN = process.env.CF_TRUSTED_ORIGIN ?? "https://rawda-mocha.vercel.app";
const run = Date.now().toString(36);
const email = (who: string) => `${who}-${run}@example.com`;
const HANDOFF_FAILED = "We couldn’t sign the adult account out of this device first.";

/** Server sign-in links carry the token in the fragment: /sign-in/verify?next=…#token=… */
const tokenOf = (link: string) => new URLSearchParams(new URL(link).hash.slice(1)).get("token") ?? "";

/** Makes the browser's DELETE /api/v1/session fail, as if the server or network couldn't revoke the session. */
async function failSessionRevocation(page: Page, how: "503" | "offline") {
  await page.route("**/api/v1/session", (route) => {
    if (route.request().method() !== "DELETE") return route.continue();
    return how === "offline"
      ? route.abort("internetdisconnected")
      : route.fulfill({ status: 503, contentType: "application/json", body: '{"error":{"code":"failed"}}' });
  });
}
const restoreSessionRevocation = (page: Page) => page.unroute("**/api/v1/session");

/**
 * The magic-link limit (20 per client per 15 minutes) also applies locally and every local request shares
 * one client bucket, so the suite clears the *local* D1 rate-limit rows before and after it runs.
 */
function localD1(sql: string) {
  const host = new URL(process.env.BASE_URL ?? "http://localhost:8787").hostname;
  if (host !== "localhost" && host !== "127.0.0.1") throw new Error("Refusing to change D1 outside a local preview.");
  execFileSync("npx", ["wrangler", "d1", "execute", "DB", "--local", "--command", sql], { stdio: "ignore" });
}
const resetLocalRateLimits = () => localD1('DELETE FROM "rateLimit"');

test.beforeAll(() => {
  if (!LOG || !fs.existsSync(LOG)) throw new Error("Set CF_PREVIEW_LOG to the log file of the running `npm run preview`.");
  resetLocalRateLimits();
});
test.afterAll(resetLocalRateLimits);

const logSize = () => fs.statSync(LOG!).size;
/** Log text written after byte offset `from` (offsets are bytes; the log has multi-byte characters). */
const logSince = (from: number) => fs.readFileSync(LOG!).subarray(from).toString("utf8");

/** Waits for the sign-in link the server printed for `address` after byte offset `from`. */
async function linkFor(address: string, role: "family" | "teacher", from: number): Promise<string> {
  const pattern = new RegExp(`\\[auth\\] Local ${role} sign-in link for ${address.replace(/[.+]/g, "\\$&")}: (\\S+)`);
  for (let i = 0; i < 50; i++) {
    const fd = fs.openSync(LOG!, "r");
    const size = fs.fstatSync(fd).size;
    const buf = Buffer.alloc(Math.max(0, size - from));
    fs.readSync(fd, buf, 0, buf.length, from);
    fs.closeSync(fd);
    const m = buf.toString("utf8").match(pattern);
    if (m) return m[1];
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error(`No ${role} sign-in link was logged for ${address}`);
}

/** Asserts that no link is printed for `address` (ineligible requests get the same answer but no email). */
async function expectNoLink(address: string, from: number) {
  await new Promise((r) => setTimeout(r, 1500));
  const text = logSince(from);
  expect(text).not.toContain(`sign-in link for ${address}:`);
}

async function sessionUser(req: APIRequestContext) {
  const res = await req.get("/api/v1/session");
  expect(res.ok()).toBeTruthy();
  return ((await res.json()) as { data: { mode: string; user: { role: string; email: string } | null } }).data;
}

async function requestLinkInUi(page: Page, panel: "family" | "teacher", address: string) {
  if (panel === "family") {
    await page.goto("/family/sign-in?next=%2Ffamily");
    await page.getByLabel("Your email").fill(address);
    await page.getByRole("button", { name: "Email me a sign-in link" }).click();
  } else {
    await page.goto("/sign-in?role=teacher");
    await page.getByLabel("Work email").fill(address);
    await page.getByRole("button", { name: "Send sign-in link" }).click();
  }
  await expect(page.getByRole("heading", { name: "Check your email" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Open sign-in link (demo)" })).toHaveCount(0);
}

/** Signs an API client in through the real endpoints (link request → logged link → POST exchange). */
async function apiSignIn(baseURL: string, address: string) {
  const ctx = await playwrightRequest.newContext({ baseURL, extraHTTPHeaders: { Origin: baseURL } });
  const from = logSize();
  const res = await ctx.post("/api/auth/sign-in/magic-link", { data: { email: address, metadata: { role: "family", next: "/family" } } });
  expect(res.status()).toBe(200);
  const token = tokenOf(await linkFor(address, "family", from));
  const verified = await ctx.post("/api/v1/auth/verify", { data: { token } });
  expect(verified.status()).toBe(200);
  return ctx;
}

test("a family signs in with an emailed link; the D1 session survives reloads and sign-out revokes it", async ({ page, context, baseURL }) => {
  const parent = email("family");
  const from = logSize();
  await requestLinkInUi(page, "family", parent);
  await expect(page.getByText("The sign-in link is printed in the terminal running the app.")).toBeVisible();

  const link = await linkFor(parent, "family", from);
  expect(new URL(link).pathname).toBe("/sign-in/verify");
  expect(new URL(link).search).not.toContain("token");
  const token = tokenOf(link);
  expect(token.length).toBeGreaterThan(16);
  await page.goto(link);
  await page.waitForURL("**/family");
  expect(page.url()).not.toContain("token");
  await expect(page.getByRole("heading", { level: 1, name: "Welcome" })).toBeVisible();
  // The token was never sent in a request URL: the server log holds it once, in the local email sink line.
  expect(fs.readFileSync(LOG!, "utf8").split(token).length - 1).toBe(1);

  const status = await sessionUser(page.request);
  expect(status).toMatchObject({ mode: "server", user: { role: "family", email: parent } });
  const cookie = (await context.cookies()).find((c) => c.name === "alr.session_token");
  expect(cookie).toMatchObject({ httpOnly: true, sameSite: "Lax", path: "/" });

  // Persistence: reload, then a second tab.
  await page.reload();
  await expect(page.getByRole("heading", { level: 1, name: "Welcome" })).toBeVisible();
  const second = await context.newPage();
  await second.goto("/family/settings");
  await expect(second).toHaveURL(/\/family\/settings$/);
  await second.close();

  // The same link can't be used twice.
  const reuse = await context.browser()!.newContext({ baseURL });
  const reusePage = await reuse.newPage();
  await reusePage.goto(link);
  await expect(reusePage.getByRole("heading", { name: "This sign-in link didn’t work" })).toBeVisible();
  await reuse.close();

  // Sign out from the workspace: the server session is revoked, not just the cookie removed.
  await page.getByRole("button", { name: "Sign out" }).filter({ visible: true }).first().click();
  await expect.poll(async () => (await sessionUser(page.request)).user).toBeNull();
  const replay = await playwrightRequest.newContext({ baseURL, extraHTTPHeaders: { Cookie: `alr.session_token=${cookie!.value}` } });
  expect((await sessionUser(replay)).user).toBeNull();
  await replay.dispose();

  await page.goto("/family");
  await page.waitForURL("**/family/sign-in**");
});

test("only an invited teacher gets a teacher link; teacher addresses never open the family area", async ({ page }) => {
  let from = logSize();
  await requestLinkInUi(page, "teacher", TEACHER);
  await page.goto(await linkFor(TEACHER, "teacher", from));
  await page.waitForURL("**/teach");
  await expect(page.getByText("Signed in as Ustadha Huda")).toBeVisible();
  expect((await sessionUser(page.request)).user).toMatchObject({ role: "teacher", email: TEACHER });

  const outsider = email("not-a-teacher");
  from = logSize();
  await requestLinkInUi(page, "teacher", outsider);
  await expectNoLink(outsider, from);

  from = logSize();
  await requestLinkInUi(page, "family", TEACHER);
  await expectNoLink(TEACHER, from);
});

test("a server session can't be forged with the browser fixture cookie", async ({ page, context, baseURL }) => {
  await context.addCookies([
    {
      name: "alr_session",
      value: encodeURIComponent(JSON.stringify({ role: "teacher", email: TEACHER, name: "Forged" })),
      url: baseURL!,
    },
  ]);
  await page.goto("/teach");
  await page.waitForURL("**/sign-in?role=teacher**");
  expect((await sessionUser(page.request)).user).toBeNull();
});

/** Signs the sample household in through the UI (parent@example.com: Amina is confirmed in the fixture). */
async function signInSampleParent(page: Page) {
  const parent = "parent@example.com";
  const from = logSize();
  await requestLinkInUi(page, "family", parent);
  await page.goto(await linkFor(parent, "family", from));
  await page.waitForURL("**/family");
  expect((await sessionUser(page.request)).user).toMatchObject({ role: "family", email: parent });
  return parent;
}

test("handing the device to a child waits for the server: a failed revoke keeps the family signed in", async ({ page }) => {
  const parent = await signInSampleParent(page);

  // The server can't confirm the revoke: the classroom doesn't open and nothing changes.
  await failSessionRevocation(page, "503");
  await page.getByRole("button", { name: "Enter classroom" }).first().click();
  await page.getByRole("button", { name: /^Enter as / }).click();
  await expect(page.getByText(HANDOFF_FAILED)).toBeVisible();
  await expect(page).toHaveURL(/\/family$/);
  expect((await sessionUser(page.request)).user).toMatchObject({ role: "family", email: parent });
  await page.reload();
  await expect(page.getByRole("heading", { level: 1, name: "Assalamu alaikum, Maryam" })).toBeVisible();

  // Once the server answers, the same handoff ends the family's server session before the child's starts.
  await restoreSessionRevocation(page);
  await page.getByRole("button", { name: "Enter classroom" }).first().click();
  await page.getByRole("button", { name: /^Enter as / }).click();
  await page.waitForURL("**/learn");
  expect((await sessionUser(page.request)).user).toBeNull();

  // The child can't walk back into the family area.
  await page.goto("/family");
  await expect(page.getByRole("heading", { name: "This page is part of the family area" })).toBeVisible();
});

test("a classroom code isn't used up when the adult session can't be revoked first", async ({ page }) => {
  const parent = await signInSampleParent(page);
  const switcher = page.getByRole("group", { name: "Learner" });
  if (await switcher.isVisible()) await switcher.getByText("Amina", { exact: true }).click();
  await page.getByRole("button", { name: /Create classroom code|Make a new code/ }).click();
  const codeEl = page.locator("p.font-mono").first();
  await expect(codeEl).toHaveText(/^[A-Z0-9]{3}-[A-Z0-9]{3}$/);
  const code = (await codeEl.textContent())!.trim();

  await page.goto("/sign-in?role=student");
  await failSessionRevocation(page, "offline");
  await page.getByLabel("Classroom code").fill(code);
  await page.getByRole("button", { name: "Enter classroom" }).click();
  await expect(page.getByText(HANDOFF_FAILED)).toBeVisible();
  await expect(page.getByRole("link", { name: "Ask for a new code (family sign-in)" })).toHaveCount(0);
  await expect(page).toHaveURL(/\/sign-in\?role=student$/);
  expect((await sessionUser(page.request)).user).toMatchObject({ role: "family", email: parent });

  await restoreSessionRevocation(page);
  await page.getByRole("button", { name: "Enter classroom" }).click();
  await page.waitForURL("**/learn");
  expect((await sessionUser(page.request)).user).toBeNull();
});

test("sign-out reports a failed revoke and stays signed in until it succeeds", async ({ page }) => {
  const parent = email("signout");
  const from = logSize();
  await requestLinkInUi(page, "family", parent);
  await page.goto(await linkFor(parent, "family", from));
  await page.waitForURL("**/family");

  await failSessionRevocation(page, "503");
  await page.getByRole("button", { name: "Sign out" }).filter({ visible: true }).first().click();
  await expect(page.getByText("You’re still signed in. We couldn’t end your session on the server.")).toBeVisible();
  await expect(page).toHaveURL(/\/family$/);
  expect((await sessionUser(page.request)).user).toMatchObject({ role: "family", email: parent });

  await restoreSessionRevocation(page);
  await page.getByRole("button", { name: "Try again" }).click();
  await page.waitForURL("**/sign-in");
  expect((await sessionUser(page.request)).user).toBeNull();
});

test("tokens only work from the fragment: tampered, missing and query-string tokens show the recovery screen", async ({ page, baseURL }) => {
  await page.goto("/sign-in/verify?next=%2Ffamily#token=not-a-real-token-value");
  await expect(page.getByRole("heading", { name: "This sign-in link didn’t work" })).toBeVisible();
  expect(page.url()).not.toContain("token");

  await page.goto("/sign-in/verify?next=%2Ffamily");
  await expect(page.getByRole("heading", { name: "This sign-in link didn’t work" })).toBeVisible();

  // A real token moved into the query string is ignored (and stripped), and stays usable from the fragment.
  const address = email("query-token");
  const from = logSize();
  const api = await playwrightRequest.newContext({ baseURL, extraHTTPHeaders: { Origin: baseURL! } });
  expect((await api.post("/api/auth/sign-in/magic-link", { data: { email: address, metadata: { role: "family" } } })).status()).toBe(200);
  const link = await linkFor(address, "family", from);
  await page.goto(`/sign-in/verify?token=${tokenOf(link)}&next=%2Ffamily`);
  await expect(page.getByRole("heading", { name: "This sign-in link didn’t work" })).toBeVisible();
  expect(page.url()).not.toContain("token");
  await page.goto(link);
  await page.waitForURL("**/family");
  await api.dispose();
});

test("the temporary Vercel origin may only request links; it gets no session, file or forwarded-host access", async ({ baseURL }) => {
  const trusted = await playwrightRequest.newContext({
    baseURL,
    extraHTTPHeaders: { Origin: TEMP_ORIGIN, "X-Forwarded-Host": new URL(TEMP_ORIGIN).host, "X-Forwarded-Proto": "https" },
  });
  const address = email("vercel-origin");
  const from = logSize();
  const res = await trusted.post("/api/auth/sign-in/magic-link", { data: { email: address, metadata: { role: "family" } } });
  expect(res.status()).toBe(200);
  expect(res.headers()["access-control-allow-origin"]).toBeUndefined();
  const link = new URL(await linkFor(address, "family", from));
  expect(link.hostname).toBe("localhost"); // links never point at the trusted origin
  const token = tokenOf(link.toString());

  expect((await trusted.post("/api/v1/auth/verify", { data: { token } })).status()).toBe(403);
  expect((await trusted.delete("/api/v1/session")).status()).toBe(403);
  expect((await trusted.post("/api/v1/files", { multipart: { file: { name: "a.txt", mimeType: "text/plain", buffer: Buffer.from("x") } } })).status()).toBe(403);
  await trusted.dispose();

  // Exact match only: other origins, lookalikes and the http variant are refused.
  for (const origin of ["https://evil.example", `${TEMP_ORIGIN}.evil.example`, "https://other.vercel.app", TEMP_ORIGIN.replace("https:", "http:")]) {
    const other = await playwrightRequest.newContext({ baseURL, extraHTTPHeaders: { Origin: origin } });
    const refused = await other.post("/api/auth/sign-in/magic-link", { data: { email: address, metadata: { role: "family" } } });
    expect(refused.status(), origin).toBe(403);
    await other.dispose();
  }
});

test("only the link request endpoint of Better Auth is public", async ({ request, baseURL }) => {
  const hidden: [string, string][] = [
    ["GET", "/api/auth/get-session"],
    ["POST", "/api/auth/sign-out"],
    ["GET", "/api/auth/magic-link/verify?token=x"],
    ["POST", "/api/auth/sign-in/email"],
    ["POST", "/api/auth/sign-up/email"],
    ["GET", "/api/auth/ok"],
  ];
  for (const [method, path] of hidden) {
    const res = await request.fetch(path, { method, headers: { Origin: baseURL! }, data: method === "POST" ? {} : undefined });
    expect(res.status(), `${method} ${path}`).toBe(404);
  }
  expect((await request.get("/api/auth/sign-in/magic-link")).status()).toBe(405);
});

test("each address gets at most five links per 15 minutes; extra requests get the same answer", async ({ baseURL }) => {
  resetLocalRateLimits();
  const ctx = await playwrightRequest.newContext({ baseURL, extraHTTPHeaders: { Origin: baseURL! } });
  const address = email("per-address");
  const from = logSize();
  for (let i = 0; i < 6; i++) {
    const res = await ctx.post("/api/auth/sign-in/magic-link", { data: { email: address, metadata: { role: "family" } } });
    expect(res.status()).toBe(200);
  }
  await new Promise((r) => setTimeout(r, 1000));
  const sent = logSince(from).split(`sign-in link for ${address}:`).length - 1;
  expect(sent).toBe(5);
  await ctx.dispose();
});

test.describe("private files in R2", () => {
  const png = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
    "base64",
  );
  const upload = (ctx: APIRequestContext, name: string, mimeType: string, buffer: Buffer) =>
    ctx.post("/api/v1/files", { multipart: { file: { name, mimeType, buffer } } });

  test("only the owner can list, download and delete a file", async ({ baseURL }) => {
    const owner = await apiSignIn(baseURL!, email("owner"));
    const other = await apiSignIn(baseURL!, email("other"));
    const anonymous = await playwrightRequest.newContext({ baseURL, extraHTTPHeaders: { Origin: baseURL! } });

    const created = await upload(owner, "receipt photo.png", "image/png", png);
    expect(created.status()).toBe(201);
    const file = ((await created.json()) as { data: { id: string; name: string; mediaType: string; byteCount: number } }).data;
    expect(file).toMatchObject({ name: "receipt photo.png", mediaType: "image/png", byteCount: png.length });

    const listed = ((await (await owner.get("/api/v1/files")).json()) as { data: { id: string }[] }).data;
    expect(listed.map((f) => f.id)).toContain(file.id);

    const download = await owner.get(`/api/v1/files/${file.id}`);
    expect(download.status()).toBe(200);
    expect(Buffer.from(await download.body()).equals(png)).toBeTruthy();
    expect(download.headers()).toMatchObject({
      "content-type": "image/png",
      "cache-control": "private, no-store",
      "x-content-type-options": "nosniff",
    });
    expect(download.headers()["content-disposition"]).toContain("attachment;");

    // Another family and a signed-out client see nothing.
    expect((await other.get(`/api/v1/files/${file.id}`)).status()).toBe(404);
    expect((await other.delete(`/api/v1/files/${file.id}`)).status()).toBe(404);
    const othersList = ((await (await other.get("/api/v1/files")).json()) as { data: { id: string }[] }).data;
    expect(othersList.map((f) => f.id)).not.toContain(file.id);
    expect((await anonymous.get(`/api/v1/files/${file.id}`)).status()).toBe(401);
    expect((await anonymous.get("/api/v1/files")).status()).toBe(401);
    expect((await upload(anonymous, "a.png", "image/png", png)).status()).toBe(401);

    // Path tricks don't escape the caller's folder.
    expect((await owner.get(`/api/v1/files/..%2F..%2Fusers`)).status()).toBe(404);

    expect((await owner.delete(`/api/v1/files/${file.id}`)).status()).toBe(204);
    expect((await owner.get(`/api/v1/files/${file.id}`)).status()).toBe(404);
    await Promise.all([owner.dispose(), other.dispose(), anonymous.dispose()]);
  });

  test("uploads are checked for type, size and origin", async ({ baseURL }) => {
    const owner = await apiSignIn(baseURL!, email("uploader"));

    // Content is checked against the extension; the declared MIME type is ignored.
    expect((await upload(owner, "photo.png", "image/png", Buffer.from("<html><script>alert(1)</script></html>"))).status()).toBe(415);
    expect((await upload(owner, "page.html", "text/html", Buffer.from("<html></html>"))).status()).toBe(415);
    expect((await upload(owner, "empty.txt", "text/plain", Buffer.alloc(0))).status()).toBe(422);
    const text = await upload(owner, "note.txt", "application/octet-stream", Buffer.from("Transfer reference ALR-1042"));
    expect(text.status()).toBe(201);
    expect(((await text.json()) as { data: { mediaType: string } }).data.mediaType).toBe("text/plain");

    const tooBig = Buffer.alloc(10 * 1024 * 1024 + 1, 0x41);
    expect((await upload(owner, "big.txt", "text/plain", tooBig)).status()).toBe(413);

    // Cookie-authenticated writes from another site are refused.
    const crossSite = await owner.post("/api/v1/files", {
      headers: { Origin: "https://evil.example" },
      multipart: { file: { name: "a.png", mimeType: "image/png", buffer: png } },
    });
    expect(crossSite.status()).toBe(403);
    await owner.dispose();
  });

  const idOf = async (res: Awaited<ReturnType<typeof upload>>) => ((await res.json()) as { data: { id: string } }).data.id;

  test("each account may start 15 uploads per 15 minutes", async ({ baseURL }) => {
    resetLocalRateLimits();
    const owner = await apiSignIn(baseURL!, email("upload-rate"));
    const ids: string[] = [];
    for (let i = 1; i <= 15; i++) {
      const res = await upload(owner, `note-${i}.txt`, "text/plain", Buffer.from(`note ${i}`));
      expect(res.status(), `upload ${i}`).toBe(201);
      ids.push(await idOf(res));
    }
    const refused = await upload(owner, "note-16.txt", "text/plain", Buffer.from("note 16"));
    expect(refused.status()).toBe(429);
    expect(((await refused.json()) as { error: { reason: string } }).error.reason).toBe("upload_rate_limited");
    const retryAfter = Number(refused.headers()["retry-after"]);
    expect(retryAfter).toBeGreaterThan(0);
    expect(retryAfter).toBeLessThanOrEqual(15 * 60);

    // The limit is per account.
    const other = await apiSignIn(baseURL!, email("upload-rate-other"));
    const otherUpload = await upload(other, "mine.txt", "text/plain", Buffer.from("mine"));
    expect(otherUpload.status()).toBe(201);

    // Once the window has passed (simulated by moving its start back 15 minutes), uploads are accepted again.
    localD1(`UPDATE "rateLimit" SET "lastRequest" = "lastRequest" - ${15 * 60 * 1000} WHERE "key" LIKE 'upload:%'`);
    const again = await upload(owner, "after-window.txt", "text/plain", Buffer.from("after"));
    expect(again.status()).toBe(201);
    ids.push(await idOf(again));

    for (const id of ids) await owner.delete(`/api/v1/files/${id}`);
    await other.delete(`/api/v1/files/${await idOf(otherUpload)}`);
    await Promise.all([owner.dispose(), other.dispose()]);
  });

  test("each account can store at most 50 files", async ({ baseURL }) => {
    resetLocalRateLimits();
    const owner = await apiSignIn(baseURL!, email("quota"));
    const ids: string[] = [];
    for (let i = 0; i < 50; i++) {
      if (i > 0 && i % 15 === 0) resetLocalRateLimits(); // stay under the 15-per-window upload limit
      const res = await upload(owner, `note-${i}.txt`, "text/plain", Buffer.from(`note ${i}`));
      expect(res.status(), `upload ${i + 1}`).toBe(201);
      ids.push(await idOf(res));
    }
    const full = await upload(owner, "one-more.txt", "text/plain", Buffer.from("one more"));
    expect(full.status()).toBe(409);
    expect(((await full.json()) as { error: { reason: string } }).error.reason).toBe("storage_quota_exceeded");
    expect(((await (await owner.get("/api/v1/files")).json()) as { data: unknown[] }).data).toHaveLength(50);

    // Deleting frees space.
    expect((await owner.delete(`/api/v1/files/${ids.shift()}`)).status()).toBe(204);
    const replaced = await upload(owner, "replacement.txt", "text/plain", Buffer.from("replacement"));
    expect(replaced.status()).toBe(201);
    ids.push(await idOf(replaced));

    for (const id of ids) await owner.delete(`/api/v1/files/${id}`);
    await owner.dispose();
  });
});

test("sign-in link requests are rate limited per client", async ({ baseURL }) => {
  resetLocalRateLimits();
  const ctx = await playwrightRequest.newContext({ baseURL, extraHTTPHeaders: { Origin: baseURL! } });
  let attempt = 0;
  let status = 0;
  while (status !== 429 && attempt < 25) {
    attempt += 1;
    const res = await ctx.post("/api/auth/sign-in/magic-link", { data: { email: email(`limit-${attempt}`), metadata: { role: "family" } } });
    status = res.status();
  }
  expect(status).toBe(429);
  expect(attempt).toBe(21);
  await ctx.dispose();
});
