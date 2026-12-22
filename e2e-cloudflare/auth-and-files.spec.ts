import { execFileSync } from "node:child_process";
import fs from "node:fs";
import { expect, request as playwrightRequest, test, type APIRequestContext, type Page } from "@playwright/test";

/**
 * Runs against `npm run preview` (local workerd with simulated D1 and R2, AUTH_EMAIL_DELIVERY=log).
 * See playwright.cloudflare.config.ts. Every run uses fresh email addresses, so it can be repeated.
 */
const credentials = { password: "LocalTest!", confirmPassword: "LocalTest!" };
const LOG = process.env.CF_PREVIEW_LOG;
const TEACHER = process.env.CF_TEST_TEACHER ?? "teacher@alrawda.example";
const run = Date.now().toString(36);
const email = (who: string) => `${who}-${run}@example.com`;
const HANDOFF_FAILED = "The classroom didn’t open.";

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
 * The code limit (30 per client per 15 minutes) also applies locally and every local request shares
 * one client bucket, so the suite clears the *local* D1 rate-limit rows before and after it runs.
 */
function localD1(sql: string) {
  const host = new URL(process.env.BASE_URL ?? "http://localhost:8787").hostname;
  if (host !== "localhost" && host !== "127.0.0.1") throw new Error("Refusing to change D1 outside a local preview.");
  execFileSync("npx", ["wrangler", "d1", "execute", "DB", "--local", ...(process.env.CF_PERSIST ? ["--persist-to", process.env.CF_PERSIST] : []), "--command", sql], { stdio: "ignore" });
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

/** Waits for the sign-in code the server printed for `address` after byte offset `from`. */
async function codeFor(address: string, role: "family" | "teacher", from: number): Promise<string> {
  const pattern = new RegExp(`\\[auth\\] Local ${role} code for ${address.replace(/[.+]/g, "\\$&")}: (\\S+)`);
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
  throw new Error(`No ${role} sign-in code was logged for ${address}`);
}

/** Asserts that no code is printed for `address` (ineligible requests get the same answer but no email). */
async function expectNoCode(address: string, from: number) {
  await new Promise((r) => setTimeout(r, 1500));
  const text = logSince(from);
  expect(text).not.toContain(`code for ${address}:`);
}

async function sessionUser(req: APIRequestContext) {
  const res = await req.get("/api/v1/session");
  expect(res.ok()).toBeTruthy();
  return ((await res.json()) as { data: { mode: string; user: { role: string; email: string } | null } }).data;
}

async function requestCodeInUi(page: Page, address: string) {
  await page.goto("/family/sign-in?next=%2Ffamily");
  await page.getByRole("button", { name: "Create account" }).click();
  await page.getByLabel("Your email").fill(address);
  await expect(page.getByLabel("Six-digit code")).toHaveCount(0);
  await page.getByLabel("Password", { exact: true }).fill(credentials.password);
  await page.getByLabel("Confirm password").fill(credentials.confirmPassword);
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByRole("heading", { name: "Check your email" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Open sign-in link (demo)" })).toHaveCount(0);
}

async function enterOtp(page: Page, code: string) {
  expect(code).toMatch(/^\d{6}$/);
  await page.getByLabel("Six-digit code").fill(code);
  await expect(page.getByLabel("Confirm password")).toHaveCount(0);
  await page.getByRole("button", { name: "Verify email" }).click();
}
async function apiSignIn(baseURL: string, address: string, role: "family" | "teacher" = "family") {
  const ctx = await playwrightRequest.newContext({ baseURL, extraHTTPHeaders: { Origin: baseURL } });
  if (role === "teacher") {
    // Set the password by code once; later tests sign in with it, which keeps other teacher sessions.
    const login = await ctx.post("/api/v1/auth/password", { data: { email: address, role, password: credentials.password } });
    if (login.status() === 200) return ctx;
  }
  const from = logSize();
  const purpose = role === "teacher" ? "recovery" : "setup";
  const res = await ctx.post("/api/v1/auth/request", { data: { email: address, role, purpose } });
  expect(res.status()).toBe(200);

  const code = await codeFor(address, role, from);
  if (role === "teacher") {
    // Teachers can't create an account, so recovery sets the password.
    const checked = await ctx.post("/api/v1/auth/verify", { data: { email: address, role, code, purpose } });
    const { data } = (await checked.json()) as { data: { proof: string } };
    const reset = await ctx.post("/api/v1/auth/reset", { data: { email: address, role, purpose, proof: data.proof, ...credentials } });
    expect(reset.status()).toBe(200);
    return ctx;
  }
  const verified = await ctx.post("/api/v1/auth/verify", { data: { email: address, role, code, ...credentials } });
  if (verified.status() === 409) {
    const login = await ctx.post("/api/v1/auth/password", { data: { email: address, role, password: credentials.password } });
    expect(login.status()).toBe(200);
  } else expect(verified.status()).toBe(200);
  return ctx;
}

test("password recovery rejects mismatches and replaces the old password and session", async ({ page, baseURL }) => {
  const address = email("recovery");
  const original = await apiSignIn(baseURL!, address);
  const login = (password: string) => page.request.post("/api/v1/auth/password", {
    headers: { Origin: baseURL! }, data: { email: address, role: "family", password },
  });
  expect((await login(credentials.password)).status()).toBe(200);
  await page.context().clearCookies();
  await page.goto("/family/sign-in");
  await page.getByRole("button", { name: "Forgot password?" }).click();
  await page.getByLabel("Your email").fill(address);
  const from = logSize();
  await page.getByRole("button", { name: "Send code" }).click();
  await page.getByLabel("Six-digit code").fill(await codeFor(address, "family", from));
  await expect(page.locator('input[type=password]')).toHaveCount(0);
  const verified = page.waitForResponse((res) => res.url().endsWith("/api/v1/auth/verify"));
  await page.getByRole("button", { name: "Verify code" }).click();
  const { data: { proof } } = await (await verified).json();
  expect(proof).toBeTruthy();
  expect((await sessionUser(page.request)).user).toBeNull();
  const replacement = "Changed!";
  const tryReset = (password: string, token: string) => original.post("/api/v1/auth/reset", {
    data: { email: address, role: "family", purpose: "recovery", password, confirmPassword: password, proof: token },
  });
  expect((await tryReset(replacement, crypto.randomUUID())).status()).toBe(422);
  for (const weak of ["Short!", "nocapital!", "NoSpecial"]) expect((await tryReset(weak, proof)).status()).toBe(422);
  await page.getByLabel("New password").fill(replacement);
  await page.getByLabel("Confirm password").fill(credentials.password);
  const reset = page.getByRole("button", { name: "Reset password" });
  await reset.click();
  await expect(page.getByText("Passwords do not match.")).toBeVisible();
  await page.getByLabel("Confirm password").fill(replacement);
  await reset.click();
  await page.waitForURL("**/family");
  expect((await sessionUser(original)).user).toBeNull();
  expect((await tryReset(credentials.password, proof)).status()).toBe(422);
  expect((await login(credentials.password)).status()).toBe(401);
  expect((await login(replacement)).status()).toBe(200);
  await original.dispose();
});

test("a family signs in with an emailed code; the D1 session survives reloads and sign-out revokes it", async ({
  page,
  context,
  baseURL,
}) => {
  const parent = email("family");
  const from = logSize();
  await requestCodeInUi(page, parent);
  await expect(page.getByText("The code is printed in the terminal running the app.")).toBeVisible();

  const code = await codeFor(parent, "family", from);
  await enterOtp(page, code);
  await page.waitForURL("**/family");
  expect(page.url()).not.toContain("token");
  await expect(page.getByRole("heading", { level: 1, name: "Welcome" })).toBeVisible();

  const status = await sessionUser(page.request);
  expect(status).toMatchObject({ mode: "server", user: { role: "family", email: parent } });
  const cookie = (await context.cookies()).find((c) => c.name === "alr.sid");
  expect(cookie).toMatchObject({ httpOnly: true, sameSite: "Lax", path: "/" });

  // Persistence: reload, then a second tab.
  await page.reload();
  await expect(page.getByRole("heading", { level: 1, name: "Welcome" })).toBeVisible();
  const second = await context.newPage();
  await second.goto("/family/settings");
  await expect(second).toHaveURL(/\/family\/settings$/);
  await second.close();

  const reuse = await page.request.post("/api/v1/auth/verify", {
    headers: { Origin: baseURL! },
    data: { email: parent, role: "family", code, ...credentials },
  });
  expect(reuse.status()).toBe(422);
  // Sign out from the workspace: the server session is revoked, not just the cookie removed.
  await page.getByRole("button", { name: "Sign out" }).filter({ visible: true }).first().click();
  await expect.poll(async () => (await sessionUser(page.request)).user).toBeNull();
  const replay = await playwrightRequest.newContext({ baseURL, extraHTTPHeaders: { Cookie: `alr.sid=${cookie!.value}` } });
  expect((await sessionUser(replay)).user).toBeNull();
  await replay.dispose();

  await page.goto("/family");
  await page.waitForURL("**/family/sign-in**");
});

test("only an invited teacher gets a teacher code; teacher addresses never open the family area", async ({ page, baseURL }) => {
  let from = logSize();
  await requestCodeInUi(page, TEACHER);
  await enterOtp(page, await codeFor(TEACHER, "teacher", from));
  await expect(page.getByText("An account can’t be created with this email.")).toBeVisible();
  expect((await sessionUser(page.request)).user).toBeNull();

  await page.goto("/family/sign-in?role=teacher");
  await expect(page.getByRole("button", { name: "Create account" })).toHaveCount(0);
  await page.getByRole("button", { name: "Forgot password?" }).click();
  await page.getByLabel("Your email").fill(TEACHER);
  from = logSize();
  await page.getByRole("button", { name: "Send code" }).click();
  await page.getByLabel("Six-digit code").fill(await codeFor(TEACHER, "teacher", from));
  await page.getByRole("button", { name: "Verify code" }).click();
  await page.getByLabel("New password").fill(credentials.password);
  await page.getByLabel("Confirm password").fill(credentials.confirmPassword);
  await page.getByRole("button", { name: "Reset password" }).click();
  await page.waitForURL("**/teach");
  await expect(page.getByRole("heading", { name: "Overview" })).toBeVisible();
  expect((await sessionUser(page.request)).user).toMatchObject({ role: "teacher", email: TEACHER });

  const outsider = email("not-a-teacher");
  from = logSize();
  await page.request.post("/api/v1/auth/request", { headers: { Origin: baseURL! }, data: { email: outsider, role: "teacher" } });
  await expectNoCode(outsider, from);

  from = logSize();
  await page.request.post("/api/v1/auth/request", { headers: { Origin: baseURL! }, data: { email: TEACHER, role: "family" } });
  await expectNoCode(TEACHER, from);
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
  await page.waitForURL("**/family/sign-in**");
  expect((await sessionUser(page.request)).user).toBeNull();
});

/** Signs the sample household in through the UI (parent@example.com: Amina is confirmed in the fixture). */
type State = Record<string, { id: string; [key: string]: unknown }[]>;
/** Runs a command as the browser does and returns the status, result and new state. */
async function command(ctx: APIRequestContext, name: string, args: unknown[]) {
  const res = await ctx.post("/api/v1/state", { data: { name, args } });
  const { data } = (await res.json()) as { data?: { result: { id: string } & Record<string, unknown>; state: State } };
  return { status: res.status(), result: data?.result, state: data?.state };
}
const stateOf = async (ctx: APIRequestContext) => ((await (await ctx.get("/api/v1/state")).json()) as { data: State }).data;

async function newCohort(teacher: APIRequestContext, capacity = 8) {
  const res = await teacher.post("/api/v1/cohorts", {
    data: { name: `Group ${crypto.randomUUID().slice(0, 6)}`, schedule: "Saturdays 9 AM", startDate: "2026-01-03", endDate: "2027-06-30", capacity, feeCents: 9600 },
  });
  expect(res.status()).toBe(201);
  return ((await res.json()) as { data: { id: string } }).data.id;
}

/** A family with one student whose enrollment is sent and, by default, confirmed by the teacher. */
async function enrolled(baseURL: string, teacher: APIRequestContext, address: string, cohort: string, confirm = true) {
  const family = await apiSignIn(baseURL, address);
  expect((await command(family, "updateAdultName", ["me", "Maryam Hassan"])).status).toBe(200);
  const draft = await command(family, "saveEnrollmentLearner", ["me", { displayName: "Amina", ageBand: "8-9" }]);
  expect(draft.status).toBe(200);
  const { id: enrollment, learnerId } = draft.state!.enrollments[0] as { id: string; learnerId: string };
  expect((await command(family, "saveEnrollmentCohort", [enrollment, cohort])).status).toBe(200);
  const sent = await command(family, "submitEnrollment", [enrollment]);
  if (confirm) {
    expect(sent.status).toBe(200);
    expect((await command(teacher, "confirmEnrollment", [enrollment])).status).toBe(200);
  }
  return { family, enrollment, learner: learnerId, sent: sent.status };
}

const newLesson = (cohortId: string, id: string, date: string) => ({
  id, track: "arabic", cohortId, week: 1, title: "Greetings", objective: "Say hello", date, time: "16:30", durationMin: 45, meetingUrl: "",
  status: "draft", session: "scheduled", recap: "", materials: [], activity: "", replay: "none", updatedAt: "",
});

async function signInSampleParent(page: Page, baseURL: string) {
  const parent = `parent-${crypto.randomUUID().slice(0, 8)}@example.com`;
  const teacher = await apiSignIn(baseURL, TEACHER, "teacher");
  const { family } = await enrolled(baseURL, teacher, parent, await newCohort(teacher));
  await Promise.all([teacher.dispose(), family.dispose()]);
  await page.goto("/family/sign-in");
  await page.getByLabel("Your email").fill(parent);
  await page.getByLabel("Password", { exact: true }).fill(credentials.password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page.waitForURL("**/family");
  expect((await sessionUser(page.request)).user).toMatchObject({ role: "family", email: parent });
  return parent;
}

test("records are kept in D1 and each account sees only its own", async ({ baseURL }) => {
  resetLocalRateLimits();
  const teacher = await apiSignIn(baseURL!, TEACHER, "teacher");
  const cohort = await newCohort(teacher);
  const a = await enrolled(baseURL!, teacher, email("iso-a"), cohort);
  const b = await enrolled(baseURL!, teacher, email("iso-b"), cohort, false);
  expect(b.sent).toBe(200);

  // Families see one enrollment, the teacher sees both, and references differ.
  expect((await stateOf(a.family)).enrollments.map((e) => e.id)).toEqual([a.enrollment]);
  const all = (await stateOf(teacher)).enrollments.filter((e) => [a.enrollment, b.enrollment].includes(e.id));
  expect(new Set(all.map((e) => e.reference)).size).toBe(2);

  // Nobody can act on another family's rows or use another role's commands.
  const sibling = await command(a.family, "saveEnrollmentLearner", ["me", { displayName: "Bilal", ageBand: "8-9" }]);
  const draft = sibling.state!.enrollments.find((e) => e.status === "draft")!.id;
  await command(b.family, "discardEnrollmentDraft", [draft]); // finds nothing to remove
  expect((await stateOf(a.family)).enrollments.map((e) => e.id)).toEqual([a.enrollment, draft]);
  expect((await command(a.family, "discardEnrollmentDraft", [draft])).state!.enrollments).toHaveLength(1);
  expect((await command(b.family, "updateLearnerProfile", [a.learner, "Changed", "8-9"])).status).not.toBe(200);
  expect((await command(b.family, "confirmEnrollment", [b.enrollment])).status).toBe(403);
  expect((await command(a.family, "postMessage", [{ enrollmentId: b.enrollment, body: "Hello" }, []])).status).not.toBe(200);
  expect((await stateOf(a.family)).learners[0].displayName).toBe("Amina");

  // A lesson is hidden until it is published.
  const lesson = newLesson(cohort, `ls-${run}`, "2026-02-03");
  expect((await command(teacher, "saveLesson", [lesson, {}])).status).toBe(200);
  expect((await stateOf(a.family)).lessons).toHaveLength(0);
  expect((await command(teacher, "setLessonPublished", [lesson.id, true])).status).toBe(200);
  expect((await stateOf(a.family)).lessons.map((l) => l.id)).toEqual([lesson.id]);
  const anonymous = await playwrightRequest.newContext({ baseURL });
  expect((await anonymous.get("/api/v1/state")).status()).toBe(401);
  await Promise.all([teacher.dispose(), a.family.dispose(), b.family.dispose(), anonymous.dispose()]);
});

test("two families racing for the last place can't both get it", async ({ baseURL }) => {
  resetLocalRateLimits();
  const teacher = await apiSignIn(baseURL!, TEACHER, "teacher");
  const cohort = await newCohort(teacher, 1);
  const both = await Promise.all(["race-a", "race-b"].map((who) => enrolled(baseURL!, teacher, email(who), cohort, false).catch(() => null)));
  expect(both.filter((x) => x?.sent === 200)).toHaveLength(1);
  await Promise.all([teacher.dispose(), ...both.map((x) => x?.family.dispose())]);
});

test("a student's recording and a parent's file reach the teacher and nobody else", async ({ baseURL }) => {
  resetLocalRateLimits();
  const teacher = await apiSignIn(baseURL!, TEACHER, "teacher");
  const cohort = await newCohort(teacher);
  const a = await enrolled(baseURL!, teacher, email("files-a"), cohort);
  const other = await apiSignIn(baseURL!, email("files-b"));
  const send = async (ctx: APIRequestContext, name: string, buffer: Buffer) => {
    const res = await ctx.post("/api/v1/files", { multipart: { file: { name, mimeType: "application/octet-stream", buffer } } });
    return { status: res.status(), id: ((await res.json()) as { data?: { id: string } }).data?.id ?? "" };
  };

  const receipt = await send(a.family, "receipt.txt", Buffer.from("Paid in full"));
  expect(receipt.status).toBe(201);
  expect((await teacher.get(`/api/v1/files/${receipt.id}`)).status()).toBe(404); // not sent yet
  expect((await command(other, "postMessage", [{ enrollmentId: a.enrollment, body: "" }, [{ id: receipt.id }]])).status).not.toBe(200);
  expect((await command(a.family, "postMessage", [{ enrollmentId: a.enrollment, kind: "payment_proof", body: "Sent" }, [{ id: receipt.id }]])).status).toBe(200);
  expect(await (await teacher.get(`/api/v1/files/${receipt.id}`)).text()).toBe("Paid in full");
  expect((await other.get(`/api/v1/files/${receipt.id}`)).status()).toBe(404);
  expect((await a.family.delete(`/api/v1/files/${receipt.id}`)).status()).toBe(409);
  const reply = await send(teacher, "reply.txt", Buffer.from("Thank you"));
  expect((await command(teacher, "postMessage", [{ enrollmentId: a.enrollment, body: "" }, [{ id: reply.id }]])).status).toBe(200);
  expect(await (await a.family.get(`/api/v1/files/${reply.id}`)).text()).toBe("Thank you");

  // The teacher sets a reading task; the student records it.
  const lesson = newLesson(cohort, `ls-rec-${run}`, "2026-02-03");
  await command(teacher, "saveLesson", [lesson, {}]);
  await command(teacher, "setLessonPublished", [lesson.id, true]);
  const task = await command(teacher, "saveAssignment", [lesson.id, { title: "Read a line", instructions: "Read the first line.", responseType: "recording" }]);
  expect(task.status).toBe(200);
  expect((await a.family.delete("/api/v1/session", { headers: { "x-classroom-learner": a.learner } })).status()).toBe(204);
  const student = a.family;
  expect((await stateOf(student)).messages).toHaveLength(0);
  expect((await student.get(`/api/v1/files/${receipt.id}`)).status()).toBe(404);
  expect((await send(student, "note.txt", Buffer.from("text"))).status).not.toBe(201);
  const wav = Buffer.concat([Buffer.from("RIFF"), Buffer.from([36, 0, 0, 0]), Buffer.from("WAVEfmt "), Buffer.alloc(40)]);
  const audio = await send(student, "reading.wav", wav);
  expect(audio.status).toBe(201);
  const recording = { name: "reading.wav", source: "uploaded", file: { id: audio.id } };
  expect((await command(student, "submitAttempt", ["me", task.result!.id, { text: "", recording }, `att-${run}`])).status).toBe(200);
  const heard = await teacher.get(`/api/v1/files/${audio.id}`, { headers: { Range: "bytes=0-3" } });
  expect(heard.status()).toBe(206);
  expect(await heard.text()).toBe("RIFF");
  expect(heard.headers()["content-type"]).toMatch(/^audio\//);
  expect((await other.get(`/api/v1/files/${audio.id}`)).status()).toBe(404);
  await Promise.all([teacher.dispose(), student.dispose(), other.dispose()]);
});

test("handing the device to a child waits for the server: a failed revoke keeps the family signed in", async ({ page, baseURL }) => {
  const parent = await signInSampleParent(page, baseURL!);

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

test("a classroom code isn't used up when the adult session can't be revoked first", async ({ page, baseURL }) => {
  const parent = await signInSampleParent(page, baseURL!);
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
  await requestCodeInUi(page, parent);
  await enterOtp(page, await codeFor(parent, "family", from));
  await page.waitForURL("**/family");

  await failSessionRevocation(page, "503");
  await page.getByRole("button", { name: "Sign out" }).filter({ visible: true }).first().click();
  await expect(page.getByText("You’re still signed in.")).toBeVisible();
  await expect(page).toHaveURL(/\/family$/);
  expect((await sessionUser(page.request)).user).toMatchObject({ role: "family", email: parent });

  await restoreSessionRevocation(page);
  await page.getByRole("button", { name: "Try again" }).click();
  await page.waitForURL("**/sign-in");
  expect((await sessionUser(page.request)).user).toBeNull();
});

test("failed guesses lock the code and cross-origin requests are rejected", async ({ baseURL }) => {
  const ctx = await playwrightRequest.newContext({ baseURL, extraHTTPHeaders: { Origin: baseURL! } });
  const data = { email: email("lock"), role: "family" };
  const from = logSize();
  expect((await ctx.post("/api/v1/auth/request", { headers: { Origin: "https://other.example" }, data })).status()).toBe(403);
  await ctx.post("/api/v1/auth/request", { data });
  const code = await codeFor(data.email, "family", from);
  for (let i = 0; i < 5; i++) {
    expect(
      (await ctx.post("/api/v1/auth/verify", { data: { ...data, ...credentials, code: code === "000000" ? "000001" : "000000" } })).status(),
    ).toBe(422);
  }
  expect((await ctx.post("/api/v1/auth/verify", { data: { ...data, ...credentials, code } })).status()).toBe(422);
  await ctx.dispose();
});

test("only the teacher and granted classroom can read a material", async ({ baseURL }) => {
  resetLocalRateLimits();
  const teacher = await apiSignIn(baseURL!, TEACHER, "teacher");
  const address = email("granted");
  const cohort = await newCohort(teacher);
  const { family: parent, learner } = await enrolled(baseURL!, teacher, address, cohort);
  const stranger = await apiSignIn(baseURL!, email("stranger"));
  const path = "/api/v1/materials";
  const multipart = { file: { name: "note.txt", mimeType: "text/plain", buffer: Buffer.from("worksheet") } };
  expect((await parent.post(path + "/files", { multipart })).status()).toBe(403);
  const upload = await teacher.post(path + "/files", { multipart });
  expect(upload.status()).toBe(201);
  const file = (await upload.json()).data.id;
  const save = await teacher.post(path, {
    data: { title: "Test", files: [file], cohortIds: [cohort], lessonIds: [] },
  });
  expect(save.status()).toBe(200);
  const id = (await save.json()).data.id;
  const url = path + "/files?id=" + file;
  expect((await stranger.get(url)).status()).toBe(404);
  await stranger.dispose();
  expect((await parent.delete("/api/v1/session", { headers: { "x-classroom-learner": learner } })).status()).toBe(204);
  expect((await sessionUser(parent)).user).toBeNull();
  expect(await (await parent.get(url)).text()).toBe("worksheet");
  expect((await teacher.delete(path + "?id=" + id)).status()).toBe(204);
  expect((await parent.get(url)).status()).toBe(404);
  await teacher.dispose();
  await parent.dispose();
});

test("each address gets at most five codes per 15 minutes; extra requests get the same answer", async ({ baseURL }) => {
  resetLocalRateLimits();
  const ctx = await playwrightRequest.newContext({ baseURL, extraHTTPHeaders: { Origin: baseURL! } });
  const address = email("per-address");
  const from = logSize();
  for (let i = 0; i < 6; i++) {
    const res = await ctx.post("/api/v1/auth/request", { data: { email: address, role: "family" } });
    expect(res.status()).toBe(200);
  }
  await new Promise((r) => setTimeout(r, 1000));
  const sent = logSince(from).split(`code for ${address}:`).length - 1;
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

test("sign-in code requests are rate limited per client", async ({ baseURL }) => {
  resetLocalRateLimits();
  const ctx = await playwrightRequest.newContext({ baseURL, extraHTTPHeaders: { Origin: baseURL! } });
  let attempt = 0;
  let status = 0;
  while (status !== 429 && attempt < 35) {
    attempt += 1;
    const res = await ctx.post("/api/v1/auth/request", { data: { email: email(`limit-${attempt}`), role: "family" } });
    status = res.status();
  }
  expect(status).toBe(429);
  expect(attempt).toBe(31);
  await ctx.dispose();
});

test("teacher video bytes go directly to the upload URL before publishing", async ({ page, baseURL }) => {
  resetLocalRateLimits(); // the test above uses up the limit on purpose
  const teacher = await apiSignIn(baseURL!, TEACHER, "teacher");
  await page.context().addCookies((await teacher.storageState()).cookies);
  await teacher.dispose();
  const buffer = Buffer.from("mock video bytes");
  const url = "https://upload.example.org/direct";
  const asset = {
    id: crypto.randomUUID(), name: "lesson.mp4", mediaType: "video/mp4", byteCount: buffer.length,
    uploadedAt: new Date().toISOString(), uploadedBy: "Teacher", remote: true,
  };
  const calls: string[] = [];
  await page.route("**/api/v1/materials/files", async (route) => {
    expect(route.request().postDataJSON()).toEqual({ name: asset.name, byteCount: buffer.length });
    calls.push("metadata");
    await route.fulfill({ status: 201, json: { data: { asset, url } } });
  });
  await page.route(url, async (route) => {
    expect(route.request().method()).toBe("PUT");
    expect(route.request().postDataBuffer()).toEqual(buffer);
    calls.push("upload");
    await route.fulfill({ status: 200, headers: { "Access-Control-Allow-Origin": baseURL! } });
  });
  await page.route("**/api/v1/materials", async (route) => {
    if (route.request().method() !== "POST") return route.continue();
    const data = route.request().postDataJSON();
    expect(data.files).toEqual([asset.id]);
    calls.push("publish");
    await route.fulfill({ json: { data: { ...data, id: crypto.randomUUID(), files: [asset], uploadedAt: asset.uploadedAt, updatedAt: asset.uploadedAt, uploadedBy: "Teacher" } } });
  });
  await page.goto("/teach/materials");
  await page.getByRole("button", { name: "Share a material" }).first().click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Title").fill("Reading lesson");
  await dialog.locator('input[type="file"]').setInputFiles({ name: asset.name, mimeType: asset.mediaType, buffer });
  await dialog.getByRole("checkbox", { name: /whole cohort/ }).first().check();
  await dialog.getByRole("button", { name: "Share material", exact: true }).click();
  await expect.poll(() => calls).toEqual(["metadata", "upload", "publish"]);
  const playbackId = "sampleVideo";
  const claims = (aud: string) => Buffer.from(JSON.stringify({ sub: playbackId, aud, exp: Math.floor(Date.now() / 1000) + 3600 })).toString("base64url");
  const token = (aud: string) => `e30.${claims(aud)}.mock`;
  const tokens = { playback: token("v"), thumbnail: token("t"), storyboard: token("s") };
  await page.route("**/api/v1/materials/files?id=*", (route) =>
    route.fulfill({ json: { data: { status: "ready", playbackId, tokens } } }));
  await page.route("https://**.mux.com/**", (route) => route.fulfill({
    headers: { "Access-Control-Allow-Origin": "*" },
    contentType: "application/vnd.apple.mpegurl",
    body: "#EXTM3U\n#EXT-X-TARGETDURATION:10\n#EXTINF:10,\nvideo.ts\n#EXT-X-ENDLIST",
  }));
  const manifest = page.waitForRequest((r) => r.url().includes("sampleVideo.m3u8"));
  await page.getByRole("button", { name: "Play video" }).click();
  const player = page.locator("mux-player");
  await expect(player).toBeVisible();
  await expect(player.locator("media-play-button").first()).toBeAttached();
  await expect(player.locator("media-time-range").first()).toBeAttached();
  expect(new URL((await manifest).url()).searchParams.get("token")).toBe(tokens.playback);
});

test("teacher creates a cohort visible to families, who cannot create cohorts", async ({ page, baseURL }) => {
  const teacher = await apiSignIn(baseURL!, TEACHER, "teacher");
  await page.context().addCookies((await teacher.storageState()).cookies);
  await teacher.dispose();
  await page.goto("/teach/cohorts");
  await page.getByRole("button", { name: "New cohort" }).click();
  const dialog = page.getByRole("dialog");
  const name = "Weekends " + run;
  await dialog.getByLabel("Cohort name").fill(name);
  await dialog.getByLabel("Schedule (ET)").fill("Saturdays 9 AM");
  await dialog.getByLabel("Start date").fill("2030-01-12");
  await dialog.getByLabel("End date").fill("2030-01-05");
  await dialog.getByRole("button", { name: "Create cohort" }).click();
  await expect(dialog.getByRole("alert")).toBeVisible();
  await dialog.getByLabel("End date").fill("2030-02-02");
  await dialog.getByRole("button", { name: "Create cohort" }).click();
  const link = page.getByRole("link", { name: new RegExp(name) });
  await expect(link).toContainText("0 of 8");
  await page.evaluate(() => localStorage.removeItem("alrawda:state"));
  await page.reload({ waitUntil: "domcontentloaded" });
  await expect(link).toBeVisible();
  const family = await apiSignIn(baseURL!, email("group"));
  const response = await family.get("/api/v1/cohorts");
  expect((await response.json()).data).toContainEqual(expect.objectContaining({ name, feeCents: 9600 }));
  expect((await family.post("/api/v1/cohorts", { data: {} })).status()).toBe(403);
  await family.dispose();
});
