import { test } from "node:test";
import assert from "node:assert/strict";
import { generateKeyPairSync, randomUUID } from "node:crypto";
import { jwtVerify } from "jose";
import { mux, sourceId, sourceUrl } from "../src/server/mux.ts";
import { smtp } from "../src/server/email.ts";
import mailer from "nodemailer";

test("SMTP enforces TLS and preserves leading zeroes", async (t) => {
  assert.equal(smtp({}), null);
  let text = "";
  t.mock.method(mailer, "createTransport", (options: Record<string, unknown>) => {
    assert.equal(options.requireTLS, true);
    assert.equal(options.secure, true);
    assert.equal(typeof options.getSocket, "function");
    return {
      sendMail: async (message: { text: string; from: unknown }) => {
        assert.deepEqual(message.from, { name: "Al Rawda", address: "from@example.org" });
        text = message.text;
      },
    };
  });
  const send = smtp({ SMTP_HOST: "mail.example", SMTP_USER: "test", SMTP_PASSWORD: "dummy", SMTP_FROM: "from@example.org" });
  await send!("to@example.org", "001234");
  assert.match(text, /001234/);
});

test("Mux receives an expiring R2 URL and returns signed playback only after processing", async (t) => {
  const secret = randomUUID();
  const url = await sourceUrl("https://example.org", secret, "file-id");
  const token = new URL(url).searchParams.get("token")!;
  assert.equal(await sourceId(token, secret), "file-id");
  await assert.rejects(sourceId(token, randomUUID()));
  const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
  const client = mux({
    MUX_TOKEN_ID: "id",
    MUX_TOKEN_SECRET: "secret",
    MUX_SIGNING_KEY_ID: "kid",
    MUX_SIGNING_PRIVATE_KEY: Buffer.from(privateKey.export({ type: "pkcs8", format: "pem" })).toString("base64"),
  })!;
  let status = "preparing";
  t.mock.method(globalThis, "fetch", async (endpoint: string, init: RequestInit) => {
    assert.equal(endpoint, "https://api.mux.com/video/v1/assets" + (init.method === "POST" ? "" : "/asset"));
    if (init.method === "POST") {
      const body = JSON.parse(String(init.body));
      assert.deepEqual(body.inputs, [{ url }]);
      assert.deepEqual(body.playback_policies, ["signed"]);
    }
    return Response.json({ data: { id: "asset", status, playback_ids: [{ policy: "signed", id: "play" }] } });
  });
  const asset = await client.create(url);
  assert.deepEqual(await client.playback(asset), { status: "preparing" });
  status = "ready";
  const playback = new URL((await client.playback(asset)).url!);
  assert.equal(playback.origin + playback.pathname, "https://stream.mux.com/play.m3u8");
  const { payload } = await jwtVerify(playback.searchParams.get("token")!, publicKey, { audience: "v", subject: "play" });
  assert.ok(payload.exp);
  status = "errored";
  assert.deepEqual(await client.playback(asset), { status: "failed" });
  await client.remove(asset);
});
