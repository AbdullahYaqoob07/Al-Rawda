import { getCloudflareContext } from "@opennextjs/cloudflare";

/**
 * Cloudflare bindings for the current request, or `null` on a plain Node host (`next start`, Vercel).
 *
 * Only the synchronous form of `getCloudflareContext` is used: it returns the context the Worker entry
 * (or `initOpenNextCloudflareForDev` under `npm run dev:cf`) installed, and throws everywhere else. The
 * async form would start a local Wrangler simulation inside any Node process that can import Wrangler,
 * which would make a non-Cloudflare host look as if it had D1 and R2.
 */
export function cloudflareEnv(): CloudflareEnv | null {
  if (process.env.VERCEL) return null;
  try {
    return getCloudflareContext().env;
  } catch {
    return null;
  }
}

/**
 * Keeps `task` running after the response is sent, through the Worker's `ctx.waitUntil`. Returns false where
 * there is no Cloudflare context, so the caller can await the task instead. `task` must not reject.
 */
export function runAfterResponse(task: Promise<unknown>): boolean {
  if (process.env.VERCEL) return false;
  try {
    getCloudflareContext().ctx.waitUntil(task);
    return true;
  } catch {
    return false;
  }
}
