import { resolveAuth } from "@/server/auth";
import { apiError, isAllowedOrigin, serviceUnavailable } from "@/server/http";

/**
 * The only public endpoint of the sign-in Better Auth instance: request a sign-in link. Every other path of
 * it is not routed, so it answers 404: sessions are read and ended through /api/v1/session and links are
 * exchanged by /api/v1/auth/verify. (GET /api/auth/dash/validate is a separate, validate-only instance.)
 *
 * Better Auth checks Origin only when cookies are present, so the allowlist is enforced here for every
 * request: this deployment's own origins plus the exact BETTER_AUTH_TRUSTED_ORIGINS. No CORS headers are
 * sent, so a trusted origin can't read responses from a browser. Better Auth then applies the per-client
 * rate limit; sendMagicLink applies the per-address limit and eligibility.
 */
export async function POST(request: Request) {
  const resolved = resolveAuth();
  if (resolved.mode !== "server") return serviceUnavailable();
  const { ownOrigins, trustedOrigins } = resolved.settings;
  if (!isAllowedOrigin(request, [...ownOrigins, ...trustedOrigins])) {
    return apiError(403, "forbidden", "origin_mismatch", "This request didn’t come from Al Rawda.");
  }
  return resolved.auth.handler(request);
}
