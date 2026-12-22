import { validPassword, PASSWORD_HINT } from "@/lib/password-policy";
import { checkPassword, hashPassword } from "./password";
import { randomInt } from "node:crypto";
import { z } from "zod";
import { resolveAuth, rotate, publicUser, type Account } from "./auth";
import { smtp, type MailSettings } from "./email";
import { countRequest, digestKey, MAX_WINDOW_MS } from "./limits";
import { cloudflareEnv, runAfterResponse } from "./platform";
import { apiError, json, isAllowedOrigin, serviceUnavailable } from "./http";

const credentials = z.object({
  email: z.string().trim().toLowerCase().max(254).email(),
  role: z.enum(["teacher", "family"]).optional(),
  purpose: z.enum(["login", "setup", "recovery"]).default("setup"),
  proof: z.uuid().optional(),
  password: z.string().max(256).optional(),
  confirmPassword: z.string().max(256).optional(),
  code: z
    .string()
    .regex(/^\d{6}$/)
    .optional(),
});
const invalid = () => apiError(422, "invalid", "invalid_code", "Invalid or expired code. Request a new code and try again.");

export async function adultAuth(request: Request, action: "request" | "verify" | "password" | "reset") {
  const verify = action === "verify";
  const resolved = resolveAuth();
  if (resolved.mode !== "server") return serviceUnavailable();
  const { auth, settings } = resolved;
  const { db, secret } = auth;
  if (!isAllowedOrigin(request, settings.ownOrigins) || !settings.ownOrigins.includes(new URL(request.url).origin))
    return apiError(403, "forbidden", "origin_mismatch", "Invalid origin.");
  const input = credentials.safeParse(await request.json().catch(() => null));
  if (!input.success || (verify && !input.data.code)) return invalid();
  const { email, code, password, confirmPassword, purpose } = input.data;
  // Older clients may specify a role, but only the configured mailbox determines access.
  const role = email === auth.teacherEmail ? "teacher" : "family";
  if (input.data.role && input.data.role !== role) {
    if (action === "password") return apiError(401, "unauthenticated", "credentials", "Incorrect email or password.");
    return action === "request" ? json({ sent: true }) : invalid();
  }
  const reset = action === "reset";
  if (reset && (purpose !== "recovery" || !input.data.proof)) return invalid();
  if (reset || (verify && purpose === "setup")) {
    if (!password || !validPassword(password)) return apiError(422, "invalid", "password", PASSWORD_HINT);
    if (password !== confirmPassword) return apiError(422, "invalid", "password", "Passwords do not match.");
  }
  const ip = request.headers.get("cf-connecting-ip") || "local";
  if (!(await countRequest(db, await digestKey(secret, action, ip), MAX_WINDOW_MS, action === "request" ? 30 : 100)).allowed)
    return apiError(429, "rate_limited", "too_many", "Try again later.");
  if (action === "password") {
    const denied = () => apiError(401, "unauthenticated", "credentials", "Incorrect email or password.");
    if (!password) return denied();
    if (!(await countRequest(db, await digestKey(secret, "password-email", email), MAX_WINDOW_MS, 10)).allowed)
      return apiError(429, "rate_limited", "too_many", "Try again later.");
    const user = await db.prepare(`SELECT u.id,u.email,u.name,u.role,a.password FROM user u
      JOIN account a ON a.userId=u.id AND a.id='password:'||u.role||':'||u.id
      WHERE u.email=? AND u.role=? AND u.emailVerified=1`)
      .bind(email, role).first<Account & { password: string }>();
    if (!(await checkPassword(password, user?.password)) || !user)
      return denied();
    return json(publicUser(user), { headers: { "Set-Cookie": await rotate(auth, request.headers, { ...user, learner: null }) } });
  }
  if (purpose === "login") return invalid();
  const address = await digestKey(secret, role + ":" + purpose, email);
  const hash = (value: string) => digestKey(secret, address, value);
  if (action === "request") {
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

  // Exchange a recovery OTP for a single-use proof scoped to this role and address.
  // A new code replaces the row, so it also invalidates an outstanding proof.
  if (reset) {
    const used = await db.prepare("DELETE FROM login_codes WHERE address=? AND digest=? AND expires>? RETURNING address")
      .bind(address, await hash("reset:" + input.data.proof), Date.now()).first();
    if (!used) return invalid();
  } else {
    const digest = await hash(code!);
    const proof = crypto.randomUUID();
    const now = Date.now();
    const accept = purpose === "recovery"
      ? db.prepare(`UPDATE login_codes SET digest=?,attempts=5,expires=?
          WHERE address=? AND digest=? AND attempts<5 AND expires>? RETURNING address`)
          .bind(await hash("reset:" + proof), now + 600000, address, digest, now)
      : db.prepare("DELETE FROM login_codes WHERE address=? AND digest=? AND attempts<5 AND expires>? RETURNING address")
          .bind(address, digest, now);
    const [, used] = await db.batch([
      db.prepare("UPDATE login_codes SET attempts=attempts+1 WHERE address=? AND digest<>? AND attempts<5").bind(address, digest),
      accept,
    ]);
    if (!used.results.length) return invalid();
    if (purpose === "recovery") return json({ proof });
  }
  const existing = await db.prepare(`SELECT a.id FROM user u JOIN account a
    ON a.userId=u.id AND a.id='password:'||u.role||':'||u.id WHERE u.email=? AND u.role=?`).bind(email, role).first();
  // The configured teacher is invited, so a verified mailbox may set the first password through recovery.
  if (purpose === "recovery" && !existing && role !== "teacher") return invalid();
  const alreadySet = () => apiError(409, "conflict", "password_set", "An account can’t be created with this email. Sign in, or use Forgot password.");
  // Teachers only sign in: account creation is for families.
  if (purpose === "setup" && (existing || role === "teacher")) return alreadySet();
  const encoded = await hashPassword(password!);
  const now = new Date().toISOString();
  // The role has been checked against the server setting. Only a verified mailbox can claim it.
  const user = await db
    .prepare(`INSERT INTO user(id,email,name,emailVerified,role,createdAt,updatedAt) VALUES(?,?,?,1,?,?,?)
      ON CONFLICT(email) DO UPDATE SET emailVerified=1, updatedAt=excluded.updatedAt, role=excluded.role
      RETURNING id,email,name,role`)
    .bind(crypto.randomUUID(), email, role === "teacher" ? "Al Rawda" : "", role, now, now)
    .first<Account>();
  if (!user) return invalid();
  const [saved] = await db.batch([
    db.prepare(`INSERT INTO account(id,accountId,providerId,userId,password,createdAt,updatedAt)
      VALUES(?,?,'credential',?,?,?,?) ON CONFLICT(id) DO UPDATE SET password=excluded.password, updatedAt=excluded.updatedAt
      WHERE ?='recovery' RETURNING id`)
      .bind(`password:${role}:${user.id}`, user.id, user.id, encoded, now, now, purpose),
    db.prepare("DELETE FROM app_sessions WHERE user_id=?").bind(user.id),
    db.prepare("DELETE FROM classroom_codes WHERE user_id=?").bind(user.id),
  ]);
  if (!saved.results.length) return alreadySet();
  return json(publicUser(user), { headers: { "Set-Cookie": await rotate(auth, request.headers, { ...user, learner: null }) } });
}
