/**
 * Fixed-window counters in Better Auth's existing D1 `rateLimit` table (no schema change). Our keys use
 * their own prefixes (`email:`, `upload:`), so they never collide with Better Auth's `<ip>|<path>` keys.
 * One upsert per call, so concurrent isolates share the count.
 *
 * Retention: whenever one of Better Auth's own windows resets, it deletes every row in this table whose
 * `lastRequest` is older than its longest configured window (15 minutes, the sign-in link rule). Our rows
 * keep the window start in `lastRequest`, so a window of 15 minutes or less is only pruned after it has
 * ended. Longer windows would be cut short, so keep every window passed here at 15 minutes or less.
 */
export const MAX_WINDOW_MS = 15 * 60 * 1000;
export interface LimitResult {
  allowed: boolean;
  retryAfterSeconds: number;
}

export async function countRequest(db: D1Database, key: string, windowMs: number, max: number): Promise<LimitResult> {
  if (windowMs > MAX_WINDOW_MS) throw new Error("rate limit window is longer than the counter retention");
  const now = Date.now();
  const row = await db
    .prepare(
      `INSERT INTO "rateLimit" ("id", "key", "count", "lastRequest") VALUES (?1, ?2, 1, ?3)
       ON CONFLICT("key") DO UPDATE SET
         "count" = CASE WHEN ?3 - "rateLimit"."lastRequest" >= ?4 THEN 1 ELSE "rateLimit"."count" + 1 END,
         "lastRequest" = CASE WHEN ?3 - "rateLimit"."lastRequest" >= ?4 THEN ?3 ELSE "rateLimit"."lastRequest" END
       RETURNING "count", "lastRequest"`,
    )
    .bind(crypto.randomUUID(), key, now, windowMs)
    .first<{ count: number; lastRequest: number }>();
  if (!row) throw new Error("rate limit counter returned no row");
  return {
    allowed: row.count <= max,
    retryAfterSeconds: Math.max(1, Math.ceil((row.lastRequest + windowMs - now) / 1000)),
  };
}

/** Keyed digest so addresses aren't stored in the counter table. */
export async function digestKey(secret: string, scope: string, value: string) {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const mac = new Uint8Array(await crypto.subtle.sign("HMAC", key, enc.encode(`${scope}:${value}`)));
  return `${scope}:${Array.from(mac, (b) => b.toString(16).padStart(2, "0")).join("")}`;
}
