import { account, resolveAuth } from "./auth";
import { apiError, isAllowedOrigin, serviceUnavailable } from "./http";
import { cloudflareEnv } from "./platform";
import { mux } from "./mux";

export async function access(request: Request) {
  const resolved = resolveAuth();
  const env = cloudflareEnv();
  if (resolved.mode !== "server" || !env?.FILES) return serviceUnavailable();
  const { auth, settings } = resolved;
  const writing = request.method !== "GET";
  const user = await account(auth, request.headers);
  if (!user) return apiError(401, "unauthenticated", "session", "Sign in first.");
  if (writing && (user.role !== "teacher" || !isAllowedOrigin(request, settings.ownOrigins)))
    return apiError(403, "forbidden", "teacher", "Teacher access required.");
  // Only a teacher can grant access. The browser's role and enrollment cookies are never credentials.
  const condition = user.role === "teacher" ? "m.owner=?" : "EXISTS(SELECT 1 FROM json_each(m.grants) WHERE value=?)";
  const identity = user.role === "teacher" ? user.id : JSON.stringify([user.email, user.learner]);
  return { db: auth.db, user, condition, identity, env, settings, secret: auth.secret };
}
export type Stored = { id: string; descriptor: string; mux_id: string | null };
export async function discard(env: CloudflareEnv, file: Stored) {
  await env.FILES.delete("materials/" + file.id);
  if (file.mux_id) await mux(env as Parameters<typeof mux>[0])?.remove(file.mux_id);
}
