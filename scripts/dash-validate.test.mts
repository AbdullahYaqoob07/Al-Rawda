/**
 * Offline checks for the dashboard ownership check (src/server/dash-validate.ts). `fetch` is replaced by a
 * local mock that serves a JWKS made here, so nothing leaves this machine. The API key and signing keys are
 * dummies generated for the test; the real Better Auth Infrastructure keys are never used.
 *
 *   npm run test:dash      # Node 22+
 */
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { afterEach, beforeEach, test } from "node:test";

// The library reads these when no config is passed. Neither may be used.
process.env.BETTER_AUTH_API_URL = "http://attacker.invalid";
process.env.BETTER_AUTH_API_KEY = "process-env-key-must-not-be-used";

const { DASH_VALIDATE_PATH, createDashValidator } = await import("../src/server/dash-validate.ts");

const KEY = "test_dash_key_0123456789abcdefghijklmnop";
const ORIGIN = "https://al-rawda.example";
const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");
const b64u = (data: string | Uint8Array) => Buffer.from(data).toString("base64url");

const ECDSA = { name: "ECDSA", namedCurve: "P-256" } as const;
const dashKeys = await crypto.subtle.generateKey(ECDSA, true, ["sign", "verify"]);
const strangerKeys = await crypto.subtle.generateKey(ECDSA, true, ["sign", "verify"]);
const jwks = { keys: [{ ...(await crypto.subtle.exportKey("jwk", dashKeys.publicKey)), kid: "dash-1", alg: "ES256", use: "sig" }] };

async function jwt(claims: Record<string, unknown>, key = dashKeys.privateKey) {
  const now = Math.floor(Date.now() / 1000);
  const header = b64u(JSON.stringify({ alg: "ES256", kid: "dash-1", typ: "JWT" }));
  const body = b64u(JSON.stringify({ iat: now, exp: now + 300, jti: crypto.randomUUID(), apiKeyHash: sha256(KEY), ...claims }));
  const signature = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, key, new TextEncoder().encode(`${header}.${body}`));
  return `${header}.${body}.${b64u(new Uint8Array(signature))}`;
}

let calls: { url: string; method: string; headers: Headers }[] = [];
let logged: string[] = [];
let tokens: string[] = [];
let apiUrl = "";
let n = 0;
const realFetch = globalThis.fetch;
const realConsole = { log: console.log, info: console.info, warn: console.warn, error: console.error, debug: console.debug };

beforeEach(() => {
  calls = [];
  logged = [];
  tokens = [];
  // The plugin caches the JWKS per API URL; a fresh URL per test keeps the fetch counts exact.
  apiUrl = `https://dash-${++n}.test.invalid`;
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const request = new Request(input, init);
    calls.push({ url: request.url, method: request.method, headers: request.headers });
    if (request.url === `${apiUrl}/api/auth/jwks`) return Response.json(jwks);
    return new Response("unexpected", { status: 599 });
  }) as typeof fetch;
  for (const level of Object.keys(realConsole) as (keyof typeof realConsole)[]) {
    console[level] = (...args: unknown[]) => void logged.push(args.map((a) => (a instanceof Error ? `${a.message} ${a.stack}` : String(a))).join(" "));
  }
});

afterEach(() => {
  globalThis.fetch = realFetch;
  Object.assign(console, realConsole);
  const output = logged.join("\n");
  for (const secret of [KEY, "process-env-key-must-not-be-used", ...tokens]) assert.ok(!output.includes(secret), "a key or token was logged");
  // The only outbound request the check may make: the JWKS from the configured API, never the env fallback.
  for (const call of calls) assert.equal(call.url, `${apiUrl}/api/auth/jwks`);
});

const validator = () => createDashValidator({ apiKey: KEY, baseURL: ORIGIN, apiUrl });
const get = (path = DASH_VALIDATE_PATH, token?: string, init: RequestInit = {}) => {
  if (token) tokens.push(token);
  const headers = new Headers(init.headers);
  if (token) headers.set("Authorization", `Bearer ${token}`);
  return new Request(new URL(path, ORIGIN), { ...init, headers });
};
async function expectInvalid(response: Response) {
  assert.equal(response.status, 401);
  assert.equal((await response.json()).message, "Invalid API key");
  assert.equal(response.headers.get("cache-control"), "private, no-store");
}

test("a dashboard token for this key validates", async () => {
  const response = await validator().handle(get(DASH_VALIDATE_PATH, await jwt({})));
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { valid: true });
  assert.equal(response.headers.get("cache-control"), "private, no-store");
  assert.equal(response.headers.get("set-cookie"), null);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].method, "GET");
  // Server-to-server: no Origin or cookies needed.
});

test("fails closed without a token, before any network call", async () => {
  await expectInvalid(await validator().handle(get()));
  await expectInvalid(await validator().handle(get(DASH_VALIDATE_PATH, undefined, { headers: { Authorization: "Bearer" } })));
  assert.equal(calls.length, 0);
});

test("refuses malformed, foreign, mismatched and stale tokens", async () => {
  const v = validator();
  await expectInvalid(await v.handle(get(DASH_VALIDATE_PATH, "not.a.jwt")));
  await expectInvalid(await v.handle(get(DASH_VALIDATE_PATH, await jwt({}, strangerKeys.privateKey))));
  await expectInvalid(await v.handle(get(DASH_VALIDATE_PATH, await jwt({ apiKeyHash: sha256("some-other-project-key-000") }))));
  await expectInvalid(await v.handle(get(DASH_VALIDATE_PATH, await jwt({ apiKeyHash: undefined }))));
  const old = Math.floor(Date.now() / 1000) - 3600;
  await expectInvalid(await v.handle(get(DASH_VALIDATE_PATH, await jwt({ iat: old, exp: old + 300 }))));
  // A valid token whose payload was swapped keeps the old signature.
  const [h, , s] = (await jwt({ apiKeyHash: sha256("some-other-project-key-000") })).split(".");
  await expectInvalid(await v.handle(get(DASH_VALIDATE_PATH, `${h}.${b64u(JSON.stringify({ iat: Math.floor(Date.now() / 1000), apiKeyHash: sha256(KEY) }))}.${s}`)));
  assert.equal(calls.length, 1, "the JWKS is fetched once and cached");
});

test("only GET at the exact path is handled, even with a valid token", async () => {
  const v = validator();
  const token = await jwt({});
  const post = await v.handle(get(DASH_VALIDATE_PATH, token, { method: "POST", headers: { Origin: ORIGIN } }));
  assert.equal(post.status, 405);
  assert.equal(post.headers.get("allow"), "GET");
  for (const path of [
    "/api/auth/dash/config",
    "/api/auth/dash/users",
    "/api/auth/dash/impersonate-user",
    "/api/auth/dash/execute-adapter",
    "/api/auth/get-session",
    "/api/auth/sign-in/magic-link",
    "/api/auth/ok",
    "/api/auth/dash/validate/extra",
  ]) {
    assert.equal((await v.handle(get(path, token))).status, 404, path);
  }
  assert.equal(calls.length, 0);
});

test("the instance mounts the dash validate endpoint only, with no hooks, init or database", async () => {
  const { instance } = validator();
  const plugins = instance.options.plugins ?? [];
  assert.equal(plugins.length, 1);
  assert.deepEqual(Object.keys(plugins[0]).sort(), ["endpoints", "id", "version"]);
  assert.deepEqual(Object.keys(plugins[0].endpoints ?? {}), ["getDashValidate"]);
  assert.equal(instance.options.database, undefined);
  assert.equal(instance.options.basePath, "/api/auth");
  assert.deepEqual(Object.keys(instance.api).filter((name) => /dash|impersonat|audit|event/i.test(name)), ["getDashValidate"]);
  // Even called directly, other dash endpoints don't exist on this instance.
  const token = await jwt({});
  for (const path of ["/api/auth/dash/config", "/api/auth/dash/users", "/api/auth/dash/impersonate-user"]) {
    assert.equal((await instance.handler(get(path, token))).status, 404, path);
  }
});

test("refuses to start without a usable key instead of reading process.env", () => {
  for (const apiKey of ["", "   ", "short", "has a space in the key 0123456789"]) {
    assert.throws(() => createDashValidator({ apiKey, baseURL: ORIGIN, apiUrl }));
  }
});
