import { cloudflareEnv } from "./platform";
import { digestKey } from "./limits";

export type AdultRole = "family" | "teacher";
export type AuthMode = "server" | "demo" | "unavailable";
export type EmailDelivery = "smtp" | "log" | "none";
export type SessionUser = { role: AdultRole; email: string; name: string };
export type AuthSettings = { origin: string; ownOrigins: string[]; delivery: EmailDelivery };
export type Auth = { db: D1Database; secret: string; secure: boolean; teacherEmail: string };
export type Account = SessionUser & { id: string; learner: string | null };

export function resolveAuth(): { mode: "server"; auth: Auth; settings: AuthSettings } | { mode: "demo" | "unavailable" } {
  const env = cloudflareEnv();
  if (!env) return { mode: process.env.AUTH_MODE === "server" ? "unavailable" : "demo" };
  // Reuse the existing deployment's secret and host settings.
  const secret = env.BETTER_AUTH_SECRET;
  const base = URL.parse(env.BETTER_AUTH_URL);
  const local = (host: string) => ["localhost", "127.0.0.1", "[::1]"].includes(host);
  if (!env.DB || !secret || secret.length < 32 || !base) return { mode: "unavailable" };
  const secure = base.protocol === "https:";
  if (!secure && !(base.protocol === "http:" && local(base.hostname))) return { mode: "unavailable" };
  const ownOrigins = [base.origin];
  for (const host of (env.BETTER_AUTH_ALLOWED_HOSTS || "")
    .split(",")
    .map((h) => h.trim())
    .filter(Boolean)) {
    const url = URL.parse(base.protocol + "//" + host);
    if (!url || url.host !== host || (!secure && !local(url.hostname))) return { mode: "unavailable" };
    ownOrigins.push(url.origin);
  }
  const delivery = env.AUTH_EMAIL_DELIVERY;
  if (delivery === "log" && !ownOrigins.every((o) => local(new URL(o).hostname))) return { mode: "unavailable" };
  if (delivery !== "smtp" && delivery !== "log" && delivery !== "none") return { mode: "unavailable" };
  const teacherEmail = (env as CloudflareEnv & { TEACHER_EMAIL?: string }).TEACHER_EMAIL?.trim().toLowerCase() ?? "";
  return { mode: "server", auth: { db: env.DB, secret, secure, teacherEmail }, settings: { origin: base.origin, ownOrigins, delivery } };
}

export function authUi() {
  const resolved = resolveAuth();
  return { mode: resolved.mode, delivery: resolved.mode === "server" ? resolved.settings.delivery : ("none" as const) };
}

export function sessionCookie(auth: Auth, value = "", seconds = 0) {
  return `${auth.secure ? "__Host-" : ""}alr.sid=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${seconds}${auth.secure ? "; Secure" : ""}`;
}

export async function sessionKey(auth: Auth, headers: Headers) {
  const prefix = sessionCookie(auth).split("=")[0] + "=";
  const cookie = headers
    .get("cookie")
    ?.split(";")
    .map((c) => c.trim())
    .find((c) => c.startsWith(prefix));
  return cookie ? digestKey(auth.secret, "session", cookie.slice(prefix.length)) : "";
}

export async function account(auth: Auth, headers: Headers) {
  const key = await sessionKey(auth, headers);
  if (!key) return null;
  const user = await auth.db
    .prepare(
      `SELECT u.id,u.email,u.name,u.role,s.learner FROM app_sessions s
    JOIN user u ON u.id=s.user_id AND u.role=s.role WHERE s.digest=? AND s.expires>?`,
    )
    .bind(key, Date.now())
    .first<Account>();
  // Recheck on every request so a change of teacher also blocks old sessions.
  if (!user || (user.role === "teacher") !== (user.email === auth.teacherEmail)) return null;
  return user;
}

export function publicUser({ role, email, name }: SessionUser) {
  return { role, email, name };
}

export async function rotate(auth: Auth, headers: Headers, user?: Pick<Account, "id" | "role" | "learner">) {
  const statements = [
    auth.db.prepare("DELETE FROM app_sessions WHERE digest=? OR expires<=?").bind(await sessionKey(auth, headers), Date.now()),
  ];
  const token = crypto.randomUUID() + crypto.randomUUID();
  const ttl = 43200;
  if (user)
    statements.push(
      auth.db
        .prepare("INSERT INTO app_sessions VALUES (?,?,?,?,?)")
        .bind(await digestKey(auth.secret, "session", token), user.id, user.role, user.learner, Date.now() + ttl * 1000),
    );
  await auth.db.batch(statements);
  return user ? sessionCookie(auth, token, ttl) : sessionCookie(auth);
}
