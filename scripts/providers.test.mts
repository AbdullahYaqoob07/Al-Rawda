import { test } from "node:test";
import assert from "node:assert/strict";
import { generateKeyPairSync } from "node:crypto";
import { jwtVerify } from "jose";
import { mux } from "../src/server/mux.ts";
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

test("Mux direct uploads use the allowed origin and signed playback", async (t) => {
  const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
  const client = mux({
    MUX_UPLOAD_TOKEN_ID: "video",
    MUX_UPLOAD_TOKEN_SECRET: "upload",
    MUX_TOKEN_ID: "id",
    MUX_TOKEN_SECRET: "secret",
    MUX_SIGNING_KEY_ID: "kid",
    MUX_SIGNING_PRIVATE_KEY: Buffer.from(privateKey.export({ type: "pkcs8", format: "pem" })).toString("base64"),
  })!;
  let status = "preparing";
  t.mock.method(globalThis, "fetch", async (endpoint: string, init: RequestInit) => {
    const base = "https://api.mux.com/video/v1/";
    const pair = endpoint.startsWith(base + "uploads") ? "video:upload" : "id:secret";
    assert.equal(new Headers(init.headers).get("Authorization"), "Basic " + btoa(pair));
    if (endpoint === base + "uploads/direct") return Response.json({ data: { asset_id: "asset" } });
    if (init.method === "POST") {
      const body = JSON.parse(String(init.body));
      assert.equal(endpoint, base + "uploads");
      assert.equal(body.cors_origin, "https://example.org");
      assert.deepEqual(body.new_asset_settings.playback_policies, ["signed"]);
      return Response.json({ data: { id: "direct", url: "https://upload.example.org" } });
    }
    assert.equal(endpoint, base + "assets/asset");
    return Response.json({ data: { id: "asset", status, playback_ids: [{ policy: "signed", id: "play" }] } });
  });
  const { ref: asset, url } = await client.createUpload("https://example.org");
  assert.equal(url, "https://upload.example.org");
  assert.equal(asset, "upload:direct");
  assert.deepEqual(await client.playback("asset"), { status: "preparing" });
  assert.deepEqual(await client.playback(asset), { status: "preparing" });
  status = "ready";
  const playback = await client.playback(asset);
  assert.equal(playback.playbackId, "play");
  const { payload } = await jwtVerify(playback.tokens!.playback, publicKey, { audience: "v", subject: "play" });
  assert.ok(payload.exp);
  await jwtVerify(playback.tokens!.thumbnail, publicKey, { audience: "t", subject: "play" });
  await jwtVerify(playback.tokens!.storyboard, publicKey, { audience: "s", subject: "play" });
  status = "errored";
  assert.deepEqual(await client.playback(asset), { status: "failed" });
  await client.remove(asset);
});
