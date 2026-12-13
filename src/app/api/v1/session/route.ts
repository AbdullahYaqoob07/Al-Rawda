import { getSessionCookie } from "better-auth/cookies";
import { getSessionUser, resolveAuth } from "@/server/auth";
import { AUTH_COOKIE_PREFIX } from "@/server/auth-schema";
import { apiError, isAllowedOrigin, json, newRequestId, noContent } from "@/server/http";

/**
 * GET: which sign-in this deployment uses and the signed-in adult, if any (backend spec, `GET /session`).
 * DELETE: revoke this browser's server session. The browser waits for a 204 before it signs out locally,
 * hands the device to a child or accepts a classroom code, so a failure here must never look like success.
 */
export async function GET(request: Request) {
  const requestId = newRequestId();
  const resolved = resolveAuth();
  if (resolved.mode !== "server") return json({ mode: resolved.mode, delivery: "none", user: null }, { requestId });
  try {
    const user = await getSessionUser(resolved.auth, request.headers);
    return json({ mode: "server", delivery: resolved.settings.delivery, user }, { requestId });
  } catch (e) {
    console.error(`[auth] session lookup failed (${requestId})`, e instanceof Error ? e.message : e);
    return apiError(503, "failed", "session_unavailable", "We couldn’t check your sign-in. Try again.", { retryable: true, requestId });
  }
}

const COOKIE_NAMES = ["session_token", "session_data", "dont_remember"].map((n) => `${AUTH_COOKIE_PREFIX}.${n}`);

/** Expires Better Auth's cookies in both their plain and `__Secure-` forms. */
function expireAuthCookies(headers: Headers) {
  for (const name of COOKIE_NAMES) {
    headers.append("Set-Cookie", `${name}=; Max-Age=0; Path=/; HttpOnly; SameSite=Lax`);
    headers.append("Set-Cookie", `__Secure-${name}=; Max-Age=0; Path=/; HttpOnly; SameSite=Lax; Secure`);
  }
}

/** The cookie holds `<session token>.<signature>`; revoking needs only the token. */
function sessionToken(cookieValue: string) {
  let value = cookieValue;
  try {
    value = decodeURIComponent(cookieValue);
  } catch {
    /* use as is */
  }
  const dot = value.lastIndexOf(".");
  return dot > 0 ? value.slice(0, dot) : value;
}

export async function DELETE(request: Request) {
  const requestId = newRequestId();
  const resolved = resolveAuth();
  // Plain Node hosts (demo) never issue server sessions.
  if (resolved.mode === "demo") return noContent({ requestId });

  const headers = new Headers();
  if (resolved.mode === "unavailable") {
    // D1 can't be reached through a misconfigured Worker; removing the cookie still takes the session off
    // this device. The row expires on its own (12 hours).
    expireAuthCookies(headers);
    return noContent({ headers, requestId });
  }

  if (!isAllowedOrigin(request, resolved.settings.ownOrigins)) {
    return apiError(403, "forbidden", "origin_mismatch", "This request didn’t come from Al Rawda.", { requestId });
  }
  const cookie = getSessionCookie(request, { cookiePrefix: AUTH_COOKIE_PREFIX });
  if (cookie) {
    const token = sessionToken(cookie);
    try {
      const ctx = await resolved.auth.$context;
      await ctx.internalAdapter.deleteSession(token);
      // Confirm the row is gone before reporting success.
      if (await ctx.internalAdapter.findSession(token)) throw new Error("session still present after delete");
    } catch (e) {
      console.error(`[auth] session revoke failed (${requestId})`, e instanceof Error ? e.message : e);
      return apiError(503, "failed", "session_revoke_failed", "We couldn’t end the session. Try again.", {
        retryable: true,
        requestId,
        headers: { "Retry-After": "5" },
      });
    }
  }
  expireAuthCookies(headers);
  return noContent({ headers, requestId });
}
