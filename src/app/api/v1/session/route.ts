import { randomInt } from "node:crypto";
import { countRequest, digestKey } from "@/server/limits";
import { account, publicUser, resolveAuth, rotate } from "@/server/auth";
import { confirmedLearner } from "@/server/state";
import { apiError, isAllowedOrigin, json, noContent } from "@/server/http";

export async function GET(request: Request) {
  const resolved = resolveAuth();
  if (resolved.mode !== "server") return json({ mode: resolved.mode, delivery: "none", user: null });
  const user = await account(resolved.auth, request.headers);
  return json({ mode: "server", delivery: resolved.settings.delivery, user: user && !user.learner ? publicUser(user) : null });
}

export async function DELETE(request: Request) {
  const resolved = resolveAuth();
  if (resolved.mode === "demo") return noContent();
  if (resolved.mode !== "server") return new Response(null, { status: 503 });
  if (!isAllowedOrigin(request, resolved.settings.ownOrigins)) return apiError(403, "forbidden", "origin_mismatch", "Invalid origin.");
  const code = request.headers.get("x-classroom-code");
  if (code) {
    const { auth } = resolved;
    const ip = request.headers.get("cf-connecting-ip") || "local";
    if (!(await countRequest(auth.db, await digestKey(auth.secret, "classroom-ip", ip), 60000, 6)).allowed)
      return new Response(null, { status: 429 });
    const record = await auth.db
      .prepare("DELETE FROM classroom_codes WHERE digest=? AND expires>? RETURNING user_id,learner")
      .bind(await digestKey(auth.secret, "classroom", code), Date.now())
      .first<{ user_id: string; learner: string }>();
    if (!record) return new Response(null, { status: 422 });
    const cookie = await rotate(auth, request.headers, { id: record.user_id, role: "family", learner: record.learner });
    return noContent({ headers: { "Set-Cookie": cookie, "x-classroom-learner": record.learner } });
  }
  const learner = request.headers.get("x-classroom-learner");
  const user = learner ? await account(resolved.auth, request.headers) : null;
  if (learner && (!user || user.learner || user.role !== "family" || learner.length > 120))
    return apiError(403, "forbidden", "handoff", "Sign in as a parent first.");
  if (learner && user && !(await confirmedLearner(resolved.auth, user, learner)))
    return apiError(403, "forbidden", "enrollment", "This learner’s enrollment isn’t confirmed yet.");
  const cookie = await rotate(resolved.auth, request.headers, user ? { ...user, learner } : undefined);
  return noContent({ headers: { "Set-Cookie": cookie } });
}

// Parent-issued student codes only grant a learner-scoped session.
export async function POST(request: Request) {
  const resolved = resolveAuth();
  if (resolved.mode !== "server") return new Response(null, { status: 503 });
  const { auth, settings } = resolved;
  if (!isAllowedOrigin(request, settings.ownOrigins)) return new Response(null, { status: 403 });
  const user = await account(auth, request.headers);
  const learner = request.headers.get("x-classroom-learner");
  if (!learner || learner.length > 120 || !user || user.role !== "family" || user.learner) return new Response(null, { status: 403 });
  if (!(await confirmedLearner(auth, user, learner))) return new Response(null, { status: 403 });
  if (!(await countRequest(auth.db, "issue:" + user.id, 60000, 10)).allowed) return new Response(null, { status: 429 });
  const alphabet = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
  const code = Array.from({ length: 6 }, () => alphabet[randomInt(alphabet.length)]).join("");
  await auth.db
    .prepare(
      "INSERT INTO classroom_codes VALUES(?,?,?,?) ON CONFLICT(user_id,learner) DO UPDATE SET digest=excluded.digest,expires=excluded.expires",
    )
    .bind(await digestKey(auth.secret, "classroom", code), user.id, learner, Date.now() + 1800000)
    .run();
  return json(code);
}
