import { resolveAuth, toSessionUser } from "@/server/auth";
import { apiError, copySetCookies, isAllowedOrigin, json, newRequestId, serviceUnavailable } from "@/server/http";

const INVALID = "This sign-in link didn’t work. Links work once and expire after 15 minutes.";

/**
 * Exchanges a one-time sign-in token for a session cookie (backend spec, `POST /auth/links/verify`).
 * The emailed link opens /sign-in/verify, which posts the token here, so following the link alone
 * (mail scanners, previews) never consumes it.
 */
export async function POST(request: Request) {
  const requestId = newRequestId();
  const resolved = resolveAuth();
  if (resolved.mode !== "server") return serviceUnavailable(requestId);
  const { auth, settings } = resolved;
  if (!isAllowedOrigin(request, settings.ownOrigins)) {
    return apiError(403, "forbidden", "origin_mismatch", "This request didn’t come from Al Rawda.", { requestId });
  }

  let token: unknown;
  try {
    ({ token } = (await request.json()) as { token?: unknown });
  } catch {
    return apiError(400, "invalid", "malformed_json", "Send the sign-in token as JSON.", { requestId });
  }
  if (typeof token !== "string" || token.length < 16 || token.length > 256) {
    return apiError(422, "invalid", "invalid_credential", INVALID, { field: "token", requestId });
  }

  // Any session already in this browser is replaced by the new one (spec: rotate the prior session).
  const prior = await auth.api.getSession({ headers: request.headers }).catch(() => null);
  const res = await auth.api.magicLinkVerify({ query: { token }, headers: request.headers, asResponse: true });
  if (res.status !== 200) {
    return apiError(422, "invalid", "invalid_credential", INVALID, { field: "token", requestId });
  }
  const body = (await res.json()) as { token: string; user: { email: string; name?: string | null; role?: unknown } };
  if (prior && prior.session.token !== body.token) {
    const ctx = await auth.$context;
    await ctx.internalAdapter.deleteSession(prior.session.token).catch(() => {});
  }

  const headers = new Headers();
  copySetCookies(res, headers);
  return json(toSessionUser(body.user), { headers, requestId });
}
