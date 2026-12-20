import { resolveAuth } from "@/server/auth";
import { createDashValidator, type DashValidator } from "@/server/dash-validate";
import { readApiKey } from "@/server/email";
import { apiError, serviceUnavailable } from "@/server/http";
import { cloudflareEnv } from "@/server/platform";

/**
 * Better Auth Infrastructure dashboard ownership check (src/server/dash-validate.ts). Only `GET` is exported;
 * Next.js answers other methods with 405, and no other `/api/auth/dash/*` path is routed, so they answer 404.
 * The app's sign-in instance is not involved.
 *
 * The key comes from the `BETTER_AUTH_API_KEY` Worker secret binding only. Without it, or with sign-in
 * misconfigured, the check answers 503 and never succeeds.
 */
type DashEnv = CloudflareEnv & { BETTER_AUTH_API_KEY?: string };

const validators = new WeakMap<object, DashValidator>();

export async function GET(request: Request) {
  const env = cloudflareEnv() as DashEnv | null;
  const resolved = resolveAuth();
  if (!env || resolved.mode !== "server") return serviceUnavailable();
  const apiKey = readApiKey(env.BETTER_AUTH_API_KEY);
  if (!apiKey) {
    return apiError(503, "failed", "dash_unavailable", "Dashboard verification isn’t configured on this deployment.");
  }
  let validator = validators.get(env);
  if (!validator) {
    validator = createDashValidator({ apiKey, baseURL: resolved.settings.origin });
    validators.set(env, validator);
  }
  return validator.handle(request);
}
