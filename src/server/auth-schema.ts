/**
 * Better Auth options that change the database schema. The runtime config (src/server/auth.ts) and the
 * migration generator (scripts/generate-auth-migration.mts) both spread this object, so the D1 migration
 * always matches what Better Auth expects. Keep this file free of `@/` imports: the generator loads it
 * with plain Node.
 */
import type { BetterAuthOptions } from "better-auth";

export const ADULT_ROLES = ["family", "teacher"] as const;
export type AdultRole = (typeof ADULT_ROLES)[number];

/** Session cookies are named `alr.session_token` (`__Secure-alr.session_token` over HTTPS). */
export const AUTH_COOKIE_PREFIX = "alr";

export const authSchemaOptions = {
  user: {
    additionalFields: {
      // Server-assigned only (`input: false`): new magic-link users are families; teachers are provisioned
      // by an operator (docs/cloudflare.md, "Provision a teacher").
      role: { type: ["family", "teacher"], required: false, defaultValue: "family", input: false },
    },
  },
  // Shared across isolates through the `rateLimit` table in D1.
  rateLimit: { storage: "database" },
} satisfies Pick<BetterAuthOptions, "user" | "rateLimit">;
