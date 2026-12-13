import { resolveAuth, toSessionUser, type AuthSettings, type SessionUser } from "./auth";
import { apiError, isAllowedOrigin, serviceUnavailable } from "./http";
import { cloudflareEnv } from "./platform";

type Guarded =
  | { ok: true; userId: string; user: SessionUser; settings: AuthSettings; bucket: R2Bucket; db: D1Database }
  | { ok: false; response: Response };

/**
 * Authenticates a /api/v1/files request from the Better Auth session cookie (validated against D1 on
 * every call) and, for mutations, checks the Origin header. Students have no server session yet, so
 * only signed-in adults reach storage.
 */
export async function requireSignedInAdult(request: Request, requestId: string, opts: { mutation: boolean }): Promise<Guarded> {
  const resolved = resolveAuth();
  const env = cloudflareEnv();
  const bucket = env?.FILES;
  if (resolved.mode !== "server" || !env || !bucket) return { ok: false, response: serviceUnavailable(requestId) };
  if (opts.mutation && !isAllowedOrigin(request, resolved.settings.ownOrigins)) {
    return { ok: false, response: apiError(403, "forbidden", "origin_mismatch", "This request didn’t come from Al Rawda.", { requestId }) };
  }
  const session = await resolved.auth.api.getSession({ headers: request.headers }).catch(() => null);
  if (!session) {
    return { ok: false, response: apiError(401, "unauthenticated", "unauthenticated", "Sign in to continue.", { requestId }) };
  }
  return { ok: true, userId: session.user.id, user: toSessionUser(session.user), settings: resolved.settings, bucket, db: env.DB };
}
