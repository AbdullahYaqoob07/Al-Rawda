import { account, resolveAuth, publicUser, type AuthSettings, type SessionUser } from "./auth";
import { apiError, isAllowedOrigin, serviceUnavailable } from "./http";
import { cloudflareEnv } from "./platform";

type Guarded =
  | { ok: true; userId: string; user: SessionUser; learner: string | null; settings: AuthSettings; bucket: R2Bucket; db: D1Database }
  | { ok: false; response: Response };

/**
 * Authenticates a /api/v1/files request from the session cookie (validated against D1 on
 * every call) and, for mutations, checks the Origin header. A student session is refused unless the
 * route allows it with `learner`.
 */
export async function requireSignedInAdult(request: Request, requestId: string, opts: { mutation: boolean; learner?: boolean }): Promise<Guarded> {
  const resolved = resolveAuth();
  const env = cloudflareEnv();
  const bucket = env?.FILES;
  if (resolved.mode !== "server" || !env || !bucket) return { ok: false, response: serviceUnavailable(requestId) };
  if (opts.mutation && !isAllowedOrigin(request, resolved.settings.ownOrigins)) {
    return { ok: false, response: apiError(403, "forbidden", "origin_mismatch", "This request didn’t come from Al Rawda.", { requestId }) };
  }
  const session = await account(resolved.auth, request.headers).catch(() => null);
  if (!session || (session.learner && !opts.learner)) {
    return { ok: false, response: apiError(401, "unauthenticated", "unauthenticated", "Sign in to continue.", { requestId }) };
  }
  return { ok: true, userId: session.id, user: publicUser(session), learner: session.learner, settings: resolved.settings, bucket, db: env.DB };
}
