/** Response helpers for /api/v1 (backend spec §2: JSON envelope, request IDs, private caching). */

const PRIVATE_HEADERS = {
  "Cache-Control": "private, no-store",
  "X-Content-Type-Options": "nosniff",
};

export function newRequestId() {
  return crypto.randomUUID();
}

export function json(data: unknown, init: { status?: number; headers?: HeadersInit; requestId?: string } = {}) {
  const headers = new Headers(init.headers);
  for (const [k, v] of Object.entries(PRIVATE_HEADERS)) headers.set(k, v);
  headers.set("Content-Type", "application/json; charset=utf-8");
  headers.set("X-Request-Id", init.requestId ?? newRequestId());
  return new Response(JSON.stringify({ data }), { status: init.status ?? 200, headers });
}

export function noContent(init: { headers?: HeadersInit; requestId?: string } = {}) {
  const headers = new Headers(init.headers);
  for (const [k, v] of Object.entries(PRIVATE_HEADERS)) headers.set(k, v);
  headers.set("X-Request-Id", init.requestId ?? newRequestId());
  return new Response(null, { status: 204, headers });
}

export type ErrorCode = "invalid" | "unauthenticated" | "forbidden" | "not_found" | "conflict" | "rate_limited" | "failed";

export function apiError(
  status: number,
  code: ErrorCode,
  reason: string,
  message: string,
  opts: { field?: string; retryable?: boolean; requestId?: string; headers?: HeadersInit } = {},
) {
  const requestId = opts.requestId ?? newRequestId();
  const headers = new Headers(opts.headers);
  for (const [k, v] of Object.entries(PRIVATE_HEADERS)) headers.set(k, v);
  headers.set("Content-Type", "application/json; charset=utf-8");
  headers.set("X-Request-Id", requestId);
  const error = { code, reason, message, retryable: opts.retryable ?? false, ...(opts.field ? { field: opts.field } : {}) };
  return new Response(JSON.stringify({ error, requestId }), { status, headers });
}

export const serviceUnavailable = (requestId?: string) =>
  apiError(503, "failed", "auth_unavailable", "Sign-in and private files aren’t available on this deployment.", {
    retryable: true,
    requestId,
    headers: { "Retry-After": "30" },
  });

/**
 * CSRF guard for cookie-authenticated mutations: the browser's Origin must be one this deployment serves.
 * Browsers always send Origin on cross-origin and same-origin POST/PUT/DELETE fetches.
 */
export function isAllowedOrigin(req: Request, ownOrigins: string[]) {
  const origin = req.headers.get("origin");
  if (!origin) return false;
  return origin === new URL(req.url).origin || ownOrigins.includes(origin);
}

/** Copies Set-Cookie headers from a Better Auth response onto ours. */
export function copySetCookies(from: Response, to: Headers) {
  for (const cookie of from.headers.getSetCookie()) to.append("Set-Cookie", cookie);
}
