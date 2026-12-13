/**
 * Offline checks for the `better-auth` sign-in email sender (src/server/email.ts). `fetch` is replaced by a
 * local mock, so nothing leaves this machine and no email is sent. The key, token and addresses below are fake.
 *
 *   npm run test:email      # Node 22+
 */
import assert from "node:assert/strict";
import { afterEach, beforeEach, test } from "node:test";

// The library reads these at import time and when no config is passed. Neither may be used.
process.env.BETTER_AUTH_API_URL = "http://attacker.invalid";
process.env.BETTER_AUTH_API_KEY = "process-env-key-must-not-be-used";

const { BETTER_AUTH_EMAIL_API, readApiKey, sendMagicLinkEmail } = await import("../src/server/email.ts");

const KEY = "test_key_0123456789abcdefghijklmnopqrstuvwxyz";
const TOKEN = "tokenABCDEFGHIJKLMNOPQRSTUVWXYZabcdef";
const TO = "parent-test@example.com";
const link = (origin = "https://al-rawda.example") => {
  const url = new URL("/sign-in/verify", origin);
  url.searchParams.set("next", "/family");
  url.hash = new URLSearchParams({ token: TOKEN }).toString();
  return url;
};
const message = (url = link()) => ({ to: TO, link: url, appName: "Al Rawda", expiresInMinutes: 15 });

interface Call {
  url: string;
  method: string;
  headers: Headers;
  body: Record<string, unknown>;
}
let calls: Call[] = [];
let respond: (call: Call) => Response | Promise<Response> = () => Response.json({ messageId: "msg_1" });
let logged: string[] = [];
const realFetch = globalThis.fetch;
const realConsole = { log: console.log, info: console.info, warn: console.warn, error: console.error, debug: console.debug };

beforeEach(() => {
  calls = [];
  logged = [];
  respond = () => Response.json({ messageId: "msg_1" });
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const request = new Request(input, init);
    const call = { url: request.url, method: request.method, headers: request.headers, body: JSON.parse((await request.text()) || "{}") };
    calls.push(call);
    return respond(call);
  }) as typeof fetch;
  for (const level of Object.keys(realConsole) as (keyof typeof realConsole)[]) {
    console[level] = (...args: unknown[]) => void logged.push(args.map((a) => (a instanceof Error ? `${a.message} ${a.stack}` : String(a))).join(" "));
  }
});

afterEach(() => {
  globalThis.fetch = realFetch;
  Object.assign(console, realConsole);
  const output = logged.join("\n");
  for (const secret of [TOKEN, KEY, TO, "process-env-key-must-not-be-used"]) assert.ok(!output.includes(secret), "a secret or address was logged");
});

test("sends the magic-link template to the fixed Better Auth API with the explicit key", async () => {
  assert.deepEqual(await sendMagicLinkEmail(KEY, message()), { sent: true });
  assert.equal(calls.length, 1);
  const [call] = calls;
  assert.equal(call.url, `${BETTER_AUTH_EMAIL_API}/api/v1/email/send`);
  assert.equal(new URL(call.url).protocol, "https:");
  assert.equal(call.method, "POST");
  assert.equal(call.headers.get("authorization"), `Bearer ${KEY}`);
  assert.equal(call.headers.get("x-better-auth-client-ip"), null);
  assert.deepEqual(call.body, {
    template: "magic-link",
    to: TO,
    variables: { magicLink: link().toString(), userEmail: TO, appName: "Al Rawda", expirationMinutes: "15" },
  });
  // The token stays in the fragment of the link the template renders.
  const sent = new URL(String((call.body.variables as Record<string, string>).magicLink));
  assert.equal(sent.pathname, "/sign-in/verify");
  assert.equal(sent.searchParams.get("token"), null);
  assert.equal(new URLSearchParams(sent.hash.slice(1)).get("token"), TOKEN);
});

test("an empty or malformed key is refused without a request or a process.env fallback", async () => {
  for (const bad of ["", "   ", "short", "has a space in the middle 0123456789", "line\nbreak0123456789abcdef"]) {
    const outcome = await sendMagicLinkEmail(bad, message());
    assert.equal(outcome.sent, false);
  }
  assert.equal(calls.length, 0);
});

test("a link that isn't https is never sent", async () => {
  const outcome = await sendMagicLinkEmail(KEY, message(link("http://localhost:8787")));
  assert.equal(outcome.sent, false);
  assert.equal(calls.length, 0);
  assert.ok(outcome.sent === false && !outcome.reason.includes(TOKEN));
});

test("a provider error is reported without the link, token, key or address", async () => {
  respond = (call) =>
    Response.json(
      { message: `rejected ${String((call.body.variables as Record<string, string>).magicLink)} for ${TO} with ${KEY}` },
      { status: 422 },
    );
  const outcome = await sendMagicLinkEmail(KEY, message());
  assert.equal(outcome.sent, false);
  assert.ok(outcome.sent === false);
  for (const secret of [TOKEN, KEY, TO, "sign-in/verify"]) assert.ok(!outcome.reason.includes(secret), `reason leaks ${secret.slice(0, 4)}…`);
  assert.match(outcome.reason, /rejected \[redacted\]/);
});

test("an unauthorized key and an unexpected body are failures, not successes", async () => {
  respond = () => new Response(JSON.stringify({ message: "Invalid API key" }), { status: 401, headers: { "content-type": "application/json" } });
  assert.deepEqual(await sendMagicLinkEmail(KEY, message()), { sent: false, reason: "Invalid API key" });
  respond = () => Response.json(["unexpected"]);
  assert.equal((await sendMagicLinkEmail(KEY, message())).sent, false);
});

test("a network failure resolves to a failure instead of throwing", async () => {
  respond = () => {
    throw new TypeError("fetch failed");
  };
  const outcome = await sendMagicLinkEmail(KEY, message());
  assert.equal(outcome.sent, false);
});

test("readApiKey trims a usable key and rejects everything else", () => {
  assert.equal(readApiKey(`  ${KEY}\n`), KEY);
  assert.equal(readApiKey(undefined), null);
  assert.equal(readApiKey(""), null);
  assert.equal(readApiKey("short"), null);
  assert.equal(readApiKey("two words 0123456789abcdef"), null);
  assert.equal(readApiKey("x".repeat(513)), null);
});
