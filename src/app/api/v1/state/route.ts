import { ApiError } from "@/lib/api-error";
import type { Asset } from "@/lib/types";
import { account, resolveAuth, type Account } from "@/server/auth";
import { allowed, RULES, type CommandName } from "@/server/commands";
import { describe, objectKey } from "@/server/files";
import { apiError, isAllowedOrigin, json, serviceUnavailable } from "@/server/http";
import { countRequest } from "@/server/limits";
import { cloudflareEnv } from "@/server/platform";
import { loadState, saveState, scopeState } from "@/server/state";

/** Everything the signed-in teacher, family or student may see. */
export async function GET(request: Request) {
  const ctx = resolveAuth();
  if (ctx.mode !== "server") return serviceUnavailable();
  const user = await account(ctx.auth, request.headers);
  if (!user) return apiError(401, "unauthenticated", "session", "Sign in first.");
  return json(scopeState((await loadState(ctx.auth, user)).state, user));
}

/** Runs one command and returns its result with the updated state. */
export async function POST(request: Request) {
  const ctx = resolveAuth();
  if (ctx.mode !== "server") return serviceUnavailable();
  const { auth, settings } = ctx;
  if (!isAllowedOrigin(request, settings.ownOrigins)) return apiError(403, "forbidden", "origin_mismatch", "Invalid origin.");
  const user = await account(auth, request.headers);
  if (!user) return apiError(401, "unauthenticated", "session", "Your session ended. Sign in again.");
  if (Number(request.headers.get("content-length") ?? 0) > 1_000_000) return apiError(413, "invalid", "too_large", "That’s too much to save at once.");

  const body = (await request.json().catch(() => null)) as { name?: string; args?: unknown[] } | null;
  const rule = body?.name && Object.hasOwn(RULES, body.name) ? RULES[body.name as CommandName] : undefined;
  if (!rule || !allowed(rule, user)) return apiError(403, "forbidden", "command", "You can’t do that with this account.");
  const args = rule.args.safeParse(Array.isArray(body?.args) ? body.args.map((a) => a ?? undefined) : null);
  if (!args.success) return apiError(422, "invalid", "arguments", "Check the details and try again.");
  if (!(await countRequest(auth.db, `state:${user.id}`, 60_000, 300)).allowed)
    return apiError(429, "rate_limited", "state", "Too many changes at once. Wait a minute, then try again.");

  const files = (list: Asset[], audio: boolean) => ownFiles(user, list, audio);
  try {
    for (let attempt = 0; attempt < 6; attempt++) {
      const loaded = await loadState(auth, user);
      const visible = scopeState(loaded.state, user);
      const result = await rule.run({ d: loaded.state, visible, user, files }, args.data);
      if (await saveState(auth, loaded)) return json({ result: result ?? null, state: scopeState(loaded.state, user) });
      await new Promise((r) => setTimeout(r, 30 + Math.random() * 120 * (attempt + 1)));
    }
    return apiError(503, "failed", "busy", "That didn’t go through. Your changes are still here. Try again.", { retryable: true });
  } catch (error) {
    if (!(error instanceof ApiError)) throw error;
    const status = { invalid: 422, conflict: 409, forbidden: 403, rate_limited: 429, offline: 503, failed: 503 }[error.code];
    const code = error.code === "offline" ? "failed" : error.code;
    return apiError(status, code, "command", error.message, { field: error.field });
  }
}

/** Looks each file up in the sender's own storage, so a message can't point at someone else's file. */
async function ownFiles(user: Account, list: Asset[], audio: boolean): Promise<Asset[]> {
  const bucket = cloudflareEnv()?.FILES;
  return Promise.all(
    list.map(async ({ id }) => {
      const head = await bucket?.head(objectKey(user.id, id));
      const file = head ? describe(head, id) : null;
      if (!file || file.mediaType.startsWith("audio/") !== audio) throw new ApiError("invalid", "A file is no longer available. Attach it again.", "files");
      return { ...file, uploadedBy: user.learner ? "" : user.name, seedUrl: `/api/v1/files/${id}` };
    }),
  );
}
