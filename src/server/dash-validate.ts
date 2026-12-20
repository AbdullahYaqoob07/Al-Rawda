import { betterAuth, type BetterAuthPlugin } from "better-auth";
import { dash } from "@better-auth/infra";

/**
 * Better Auth Infrastructure dashboard ownership check: `GET /api/auth/dash/validate`.
 *
 * The dashboard proves it holds this project's API key by sending a short-lived JWT signed by Better Auth
 * Infrastructure. The official `dash()` plugin's `/dash/validate` endpoint verifies it: the signature against
 * the JWKS at `https://dash.better-auth.com/api/auth/jwks`, a token age of 5 minutes or less, and an
 * `apiKeyHash` claim equal to the SHA-256 of the Worker's `BETTER_AUTH_API_KEY`. A missing, malformed,
 * expired or foreign token answers the plugin's own `401 Invalid API key`.
 *
 * Only that endpoint is mounted, on a dedicated Better Auth instance that is separate from the app's sign-in
 * (src/server/auth.ts):
 * - None of `dash()`'s other endpoints (config, users, sessions, impersonation, organizations, audit logs,
 *   adapter access…), its `init` (event tracking, database hooks) or its request hooks are included, so
 *   nothing is reported to the dashboard and nothing can read or change users.
 * - No database: the instance never touches D1. Its secret is random per isolate, so it can't read or mint
 *   the app's session cookies. Telemetry is off.
 * - `handle` passes on only `GET` at exactly this path. The Next route at the same path is the only caller.
 *
 * Better Auth checks Origin only on state-changing methods, so this GET has no Origin restriction and the
 * dashboard's server-to-server request works.
 *
 * This file must stay plain erasable TypeScript with no `@/` imports: scripts/dash-validate.test.mts loads it
 * directly in Node.
 */

export const DASH_BASE_PATH = "/api/auth";
export const DASH_VALIDATE_PATH = `${DASH_BASE_PATH}/dash/validate`;
/** Better Auth Infrastructure's API origin. Fixed, so no setting can send the key anywhere else. */
export const BETTER_AUTH_DASH_API = "https://dash.better-auth.com";
const API_TIMEOUT_MS = 5000;
/** Same shape `readApiKey` (src/server/email.ts) accepts: printable ASCII without spaces. */
const API_KEY_SHAPE = /^[\x21-\x7e]{16,512}$/;

export interface DashValidatorOptions {
  /** The `BETTER_AUTH_API_KEY` Worker secret, already trimmed. Never logged. */
  apiKey: string;
  /** This deployment's canonical origin (`BETTER_AUTH_URL`). */
  baseURL: string;
  /** Overridden by the offline tests only. */
  apiUrl?: string;
}

/** The official `dash()` plugin reduced to its ownership check: no other endpoints, hooks, init or schema. */
export function dashValidateOnly(official: ReturnType<typeof dash>) {
  return {
    id: official.id,
    version: official.version,
    endpoints: { getDashValidate: official.endpoints.getDashValidate },
  } satisfies BetterAuthPlugin;
}

function randomSecret() {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

function plain(status: number, message: string, headers: HeadersInit = {}) {
  return Response.json({ message }, { status, headers: { "Cache-Control": "private, no-store", ...headers } });
}

export function createDashValidator({ apiKey, baseURL, apiUrl = BETTER_AUTH_DASH_API }: DashValidatorOptions) {
  // Fail closed. An empty key would make the library fall back to process.env.BETTER_AUTH_API_KEY.
  if (!API_KEY_SHAPE.test(apiKey)) throw new Error("dash validation needs the BETTER_AUTH_API_KEY Worker secret");
  const origin = new URL(baseURL).origin;
  const plugin = dashValidateOnly(dash({ apiKey, apiUrl, apiOptions: { timeout: API_TIMEOUT_MS } }));
  const instance = betterAuth({
    appName: "Al Rawda",
    baseURL: origin,
    basePath: DASH_BASE_PATH,
    secret: randomSecret(),
    trustedOrigins: [origin],
    telemetry: { enabled: false },
    // Per isolate, in memory: the instance has no database.
    rateLimit: { enabled: true, storage: "memory", window: 60, max: 30 },
    advanced: { ipAddress: { ipAddressHeaders: ["cf-connecting-ip"] } },
    plugins: [plugin],
  });

  return {
    /** Exposed for the offline tests. Production code calls `handle` only. */
    instance,
    async handle(request: Request): Promise<Response> {
      if (new URL(request.url).pathname !== DASH_VALIDATE_PATH) return plain(404, "Not found");
      if (request.method !== "GET") return plain(405, "Method not allowed", { Allow: "GET" });
      const response = await instance.handler(request);
      const headers = new Headers(response.headers);
      headers.set("Cache-Control", "private, no-store");
      return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
    },
  };
}

export type DashValidator = ReturnType<typeof createDashValidator>;
