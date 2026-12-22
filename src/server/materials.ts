import { account, resolveAuth } from "./auth";
import { apiError, isAllowedOrigin, serviceUnavailable } from "./http";
import { cloudflareEnv } from "./platform";
import { mux } from "./mux";
import { loadState, scopeState } from "./state";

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
  // Families and students open what their confirmed enrollments reach right now.
  const condition = user.role === "teacher" ? "m.owner=?" : "m.id IN (SELECT value FROM json_each(?))";
  const identity = user.role === "teacher" ? user.id : JSON.stringify(scopeState((await loadState(auth, user)).state, user).resources.map((r) => r.id));
  return { db: auth.db, user, condition, identity, env, settings };
}
export type Stored = { id: string; descriptor: string; mux_id: string | null };
export async function discard(env: CloudflareEnv, file: Stored) {
  if (!file.mux_id?.startsWith("upload:")) await env.FILES.delete("materials/" + file.id);
  if (file.mux_id) await mux(env)?.remove(file.mux_id);
}
