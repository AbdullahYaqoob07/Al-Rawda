import { randomInt } from "node:crypto";
import { z } from "zod";
import { resolveAuth, rotate, publicUser, type Account } from "./auth";
import { smtp, type MailSettings } from "./email";
import { countRequest, digestKey, MAX_WINDOW_MS } from "./limits";
import { cloudflareEnv, runAfterResponse } from "./platform";
import { apiError, json, isAllowedOrigin, serviceUnavailable } from "./http";

const credentials = z.object({
  email: z.string().trim().toLowerCase().max(254).email(),
  role: z.enum(["teacher", "family"]),
  code: z
    .string()
    .regex(/^\d{6}$/)
    .optional(),
});
const invalid = () => apiError(422, "invalid", "invalid_code", "Invalid or expired code. Request a new code and try again.");

export async function otp(request: Request, verify: boolean) {
  const resolved = resolveAuth();
  if (resolved.mode !== "server") return serviceUnavailable();
  const { auth, settings } = resolved;
  const { db, secret } = auth;
  if (!isAllowedOrigin(request, settings.ownOrigins) || !settings.ownOrigins.includes(new URL(request.url).origin))
    return apiError(403, "forbidden", "origin_mismatch", "Invalid origin.");
  const input = credentials.safeParse(await request.json().catch(() => null));
  if (!input.success || (verify && !input.data.code)) return invalid();
  const { role, email, code } = input.data;
  const ip = request.headers.get("cf-connecting-ip") || "local";
  if (!(await countRequest(db, await digestKey(secret, verify ? "verify" : "send", ip), MAX_WINDOW_MS, verify ? 100 : 30)).allowed)
    return apiError(429, "rate_limited", "too_many", "Try again later.");
  // Keep the teacher address exclusive to its own panel, including during verification.
  if ((role === "teacher") !== (email === auth.teacherEmail)) return verify ? invalid() : json({ sent: true });
  const address = await digestKey(secret, role, email);
  const hash = (value: string) => digestKey(secret, address, value);
  if (!verify) {
    const send = smtp(cloudflareEnv() as CloudflareEnv & MailSettings);
    if (settings.delivery === "none" || (settings.delivery === "smtp" && !send)) return serviceUnavailable();
    const allowed = await countRequest(db, await digestKey(secret, "email", email), MAX_WINDOW_MS, 5);
    if (!allowed.allowed) return json({ sent: true });
    const value = randomInt(1000000).toString().padStart(6, "0");
    await db.batch([
      db.prepare("DELETE FROM login_codes WHERE expires<=?").bind(Date.now()),
      db.prepare("DELETE FROM rateLimit WHERE lastRequest<?").bind(Date.now() - MAX_WINDOW_MS),
      db
        .prepare("INSERT OR REPLACE INTO login_codes(address,digest,expires) VALUES(?,?,?)")
        .bind(address, await hash(value), Date.now() + 600000),
    ]);
    if (settings.delivery === "log") console.info(`[auth] Local ${role} code for ${email}: ${value}`);
    else {
      const task = send!(email, value).catch(() => console.error("[auth] SMTP delivery failed"));
      if (!runAfterResponse(task)) await task;
    }
    return json({ sent: true });
  }

  // Increment failed attempts and consume a match in one transaction. Concurrent submissions cannot reuse it.
  const digest = await hash(code!);
  const [, used] = await db.batch([
    db.prepare("UPDATE login_codes SET attempts=attempts+1 WHERE address=? AND digest<>? AND attempts<5").bind(address, digest),
    db
      .prepare("DELETE FROM login_codes WHERE address=? AND digest=? AND attempts<5 AND expires>? RETURNING address")
      .bind(address, digest, Date.now()),
  ]);
  if (!used.results.length) return invalid();
  const now = new Date().toISOString();
  // The role has been checked against the server setting. Only a verified mailbox can claim it.
  const user = await db
    .prepare(`INSERT INTO user(id,email,name,emailVerified,role,createdAt,updatedAt) VALUES(?,?,?,1,?,?,?)
      ON CONFLICT(email) DO UPDATE SET emailVerified=1, updatedAt=excluded.updatedAt, role=excluded.role
      RETURNING id,email,name,role`)
    .bind(crypto.randomUUID(), email, role === "teacher" ? "Al Rawda" : "", role, now, now)
    .first<Account>();
  if (!user) return invalid();
  return json(publicUser(user), { headers: { "Set-Cookie": await rotate(auth, request.headers, { ...user, learner: null }) } });
}
