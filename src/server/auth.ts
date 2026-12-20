import { betterAuth } from "better-auth";
import { APIError } from "better-auth/api";
import { magicLink } from "better-auth/plugins/magic-link";
import { safeNext } from "@/lib/utils";
import { AUTH_COOKIE_PREFIX, authSchemaOptions, type AdultRole } from "./auth-schema";
import { readApiKey, sendMagicLinkEmail } from "./email";
import { countRequest, digestKey } from "./limits";
import { cloudflareEnv, runAfterResponse } from "./platform";

/**
 * Better Auth on Cloudflare D1.
 *
 * - `server`: running on Workers (or `npm run dev:cf`) with D1 and a valid configuration.
 * - `demo`: a plain Node host (`npm start`, the temporary Vercel deployment). There are no Cloudflare
 *   bindings there, so the server auth API answers 503 and the browser keeps the fixture sign-in.
 * - `unavailable`: on Workers but misconfigured, or a Node host with AUTH_MODE=server. Auth answers 503;
 *   it never falls back to the fixture sign-in.
 */
export type AuthMode = "server" | "demo" | "unavailable";
/**
 * `log` prints sign-in links to the server terminal and is accepted only for localhost origins.
 * `better-auth` emails them through Better Auth Infrastructure (src/server/email.ts). It needs https origins
 * and the BETTER_AUTH_API_KEY Worker secret. `none` answers 503 to every link request.
 */
export type EmailDelivery = "log" | "none" | "better-auth";

export interface AuthSettings {
  origin: string;
  /**
   * Origins this deployment answers on: the canonical origin plus BETTER_AUTH_ALLOWED_HOSTS. Only these
   * may call /api/v1 (session, link exchange, files), and sign-in links only ever point at them.
   */
  ownOrigins: string[];
  /**
   * Extra exact origins Better Auth accepts on its public endpoint (BETTER_AUTH_TRUSTED_ORIGINS), e.g. the
   * temporary Vercel deployment during local setup. They get no access to /api/v1 and never appear in links.
   */
  trustedOrigins: string[];
  delivery: EmailDelivery;
}

export interface SessionUser {
  role: AdultRole;
  email: string;
  name: string;
}

const APP_NAME = "Al Rawda";
const SESSION_SECONDS = 12 * 60 * 60;
const LINK_SECONDS = 15 * 60;
/** Backend spec ("Identity"): five link requests per address per 15 minutes; extra requests send nothing. */
const LINKS_PER_ADDRESS = 5;
const LOCAL_HOSTNAMES = new Set(["localhost", "127.0.0.1", "[::1]"]);
/** Plain DNS names or loopback only: no wildcards or patterns, which Better Auth would otherwise expand. */
const EXACT_HOSTNAME = /^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)*$|^\[::1\]$/;

const isLocalHostname = (hostname: string) => LOCAL_HOSTNAMES.has(hostname);
const list = (raw: string | undefined) =>
  (raw ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

type Settings = AuthSettings & {
  secret: string;
  baseURL: string;
  allowedHosts: string[];
  protocol: "http" | "https";
  /** Set only for `better-auth` delivery. */
  emailApiKey: string | null;
};
/**
 * BETTER_AUTH_API_KEY is an optional Worker secret (here only `better-auth` delivery reads it; the dashboard
 * ownership check in src/app/api/auth/dash/validate reads it separately), so it isn't in the generated CloudflareEnv. It is read from the binding only, never from process.env or a `.env*` file.
 */
type AuthEnv = CloudflareEnv & { BETTER_AUTH_API_KEY?: string };

function readSettings(env: AuthEnv): { ok: true; settings: Settings } | { ok: false; problem: string } {
  if (!env.DB) return { ok: false, problem: "the D1 binding DB is missing" };
  const secret = env.BETTER_AUTH_SECRET ?? "";
  if (secret.length < 32) return { ok: false, problem: "BETTER_AUTH_SECRET is missing or shorter than 32 characters" };

  let base: URL;
  try {
    base = new URL(env.BETTER_AUTH_URL ?? "");
  } catch {
    return { ok: false, problem: "BETTER_AUTH_URL is not set to an absolute URL" };
  }
  const local = isLocalHostname(base.hostname);
  if (base.protocol !== "https:" && !(base.protocol === "http:" && local)) {
    return { ok: false, problem: "BETTER_AUTH_URL must use https outside localhost" };
  }
  const protocol = base.protocol === "https:" ? "https" : "http";

  const allowedHosts = list(env.BETTER_AUTH_ALLOWED_HOSTS);
  for (const host of allowedHosts) {
    let parsed: URL;
    try {
      parsed = new URL(`${protocol}://${host}`);
    } catch {
      return { ok: false, problem: `BETTER_AUTH_ALLOWED_HOSTS has an invalid host: ${host}` };
    }
    if (parsed.host !== host.toLowerCase() || (protocol === "http" && !isLocalHostname(parsed.hostname))) {
      return { ok: false, problem: `BETTER_AUTH_ALLOWED_HOSTS entry ${host} is not allowed with ${protocol}` };
    }
  }

  const trustedOrigins: string[] = [];
  for (const raw of list(env.BETTER_AUTH_TRUSTED_ORIGINS)) {
    let parsed: URL;
    try {
      parsed = new URL(raw);
    } catch {
      return { ok: false, problem: `BETTER_AUTH_TRUSTED_ORIGINS has an invalid origin: ${raw}` };
    }
    if (
      parsed.origin !== raw.replace(/\/$/, "") ||
      !EXACT_HOSTNAME.test(parsed.hostname) ||
      (parsed.protocol !== "https:" && !isLocalHostname(parsed.hostname))
    ) {
      return { ok: false, problem: `BETTER_AUTH_TRUSTED_ORIGINS entry ${raw} must be one exact https origin (no path or wildcard)` };
    }
    trustedOrigins.push(parsed.origin);
  }

  const ownOrigins = [base.origin, ...allowedHosts.map((h) => `${protocol}://${h.toLowerCase()}`)];
  let delivery: EmailDelivery = "none";
  let emailApiKey: string | null = null;
  if (env.AUTH_EMAIL_DELIVERY === "log") {
    if (!local || ownOrigins.some((o) => !isLocalHostname(new URL(o).hostname))) {
      return { ok: false, problem: "AUTH_EMAIL_DELIVERY=log is only allowed when every auth origin is localhost" };
    }
    delivery = "log";
  } else if (env.AUTH_EMAIL_DELIVERY === "better-auth") {
    // Real email: every origin a link can point at must be https (allowed hosts share the base protocol).
    if (protocol !== "https") return { ok: false, problem: "AUTH_EMAIL_DELIVERY=better-auth needs an https BETTER_AUTH_URL" };
    emailApiKey = readApiKey(env.BETTER_AUTH_API_KEY);
    if (!emailApiKey) {
      return { ok: false, problem: "AUTH_EMAIL_DELIVERY=better-auth needs the BETTER_AUTH_API_KEY Worker secret (16 to 512 characters, no spaces)" };
    }
    delivery = "better-auth";
  } else if (env.AUTH_EMAIL_DELIVERY && env.AUTH_EMAIL_DELIVERY !== "none") {
    return { ok: false, problem: `AUTH_EMAIL_DELIVERY=${env.AUTH_EMAIL_DELIVERY} is not supported` };
  }

  return {
    ok: true,
    settings: { origin: base.origin, ownOrigins, trustedOrigins, delivery, secret, baseURL: base.origin, allowedHosts, protocol, emailApiKey },
  };
}

const deliveryUnavailable = () => new APIError("SERVICE_UNAVAILABLE", { message: "Email delivery is not configured." });

/**
 * `log` is the local email sink: the terminal running the app. readSettings only allows it when every
 * origin is loopback; this also requires the request itself to have arrived on a loopback host (so
 * `next dev` reached over the LAN can't trigger it) and the link to point at one.
 * `better-auth` only emails links to one of this deployment's own https origins.
 */
function canDeliver(settings: Settings, request: Request | undefined, link: URL) {
  if (settings.delivery === "better-auth") {
    return Boolean(settings.emailApiKey) && link.protocol === "https:" && settings.ownOrigins.includes(link.origin);
  }
  if (settings.delivery !== "log" || !request) return false;
  return isLocalHostname(new URL(request.url).hostname) && isLocalHostname(link.hostname);
}

async function deliverSignInLink(settings: Settings, to: string, role: AdultRole, link: URL) {
  if (settings.delivery === "log") {
    // The only place a sign-in token is written anywhere outside D1 (as a hash) and the email itself.
    console.info(`[auth] Local ${role} sign-in link for ${to}: ${link.toString()}`);
    return;
  }
  if (settings.delivery !== "better-auth" || !settings.emailApiKey) return;
  // Sent after the response: eligible, ineligible and over-limit requests get the same 200 in about the same
  // time, so neither the status nor the timing shows which addresses have accounts. A failure is logged
  // without the address, link or token; the person can ask for a new link.
  const sending = sendMagicLinkEmail(settings.emailApiKey, { to, link, appName: APP_NAME, expiresInMinutes: LINK_SECONDS / 60 }).then(
    (outcome) => {
      if (!outcome.sent) console.error(`[auth] A ${role} sign-in email wasn't sent: ${outcome.reason}`);
    },
  );
  if (!runAfterResponse(sending)) await sending;
}

function buildAuth(env: CloudflareEnv, settings: Settings) {
  return betterAuth({
    ...authSchemaOptions,
    appName: APP_NAME,
    database: env.DB,
    secret: settings.secret,
    baseURL: settings.allowedHosts.length
      ? { allowedHosts: [new URL(settings.baseURL).host, ...settings.allowedHosts], fallback: settings.baseURL, protocol: settings.protocol }
      : settings.baseURL,
    trustedOrigins: [...settings.ownOrigins, ...settings.trustedOrigins],
    // Links are exchanged by POST /api/v1/auth/verify from the landing page, so a mail scanner that
    // follows the URL can never consume the token (backend spec, "Identity").
    disabledPaths: ["/magic-link/verify"],
    session: { expiresIn: SESSION_SECONDS, disableSessionRefresh: true },
    rateLimit: {
      ...authSchemaOptions.rateLimit,
      enabled: true,
      window: 60,
      max: 100,
      // Per client (IP). The per-address limit is applied in sendMagicLink below.
      customRules: { "/sign-in/magic-link": { window: LINK_SECONDS, max: 20 } },
    },
    advanced: {
      cookiePrefix: AUTH_COOKIE_PREFIX,
      useSecureCookies: settings.protocol === "https",
      // Set by Cloudflare's edge and not spoofable by clients.
      ipAddress: { ipAddressHeaders: ["cf-connecting-ip"] },
    },
    telemetry: { enabled: false },
    plugins: [
      magicLink({
        expiresIn: LINK_SECONDS,
        storeToken: "hashed",
        async sendMagicLink({ email, token, url, metadata }, ctx) {
          // The token travels in the fragment, which browsers never send to a server, so it stays out of
          // request lines, access logs and Referer headers. /sign-in/verify reads it, clears it and POSTs it.
          const link = new URL("/sign-in/verify", new URL(url).origin);
          // Check delivery first so eligible and ineligible addresses get the same answer.
          if (!canDeliver(settings, ctx?.request, link)) throw deliveryUnavailable();
          const role: AdultRole | null = metadata?.role === "teacher" ? "teacher" : metadata?.role === "family" ? "family" : null;
          if (!role || !ctx) return;

          // Every address is counted, eligible or not; past the limit nothing is sent and the answer is unchanged.
          const address = email.trim().toLowerCase();
          const perAddress = await countRequest(env.DB, await digestKey(settings.secret, "email", address), LINK_SECONDS * 1000, LINKS_PER_ADDRESS);
          if (!perAddress.allowed) return;

          const existing = await ctx.context.internalAdapter.findUserByEmail(address);
          const existingRole = (existing?.user as { role?: string } | undefined)?.role;
          // Teachers are invited; a teacher address never opens the family area. Ineligible requests get
          // the same response and simply receive no email.
          if (role === "teacher" && existingRole !== "teacher") return;
          if (role === "family" && existingRole === "teacher") return;

          const home = role === "teacher" ? "/teach" : "/family";
          link.searchParams.set("next", safeNext(typeof metadata?.next === "string" ? metadata.next : null, home, home));
          link.hash = new URLSearchParams({ token }).toString();
          await deliverSignInLink(settings, address, role, link);
        },
      }),
    ],
  });
}

export type Auth = ReturnType<typeof buildAuth>;
export type ResolvedAuth =
  | { mode: "server"; auth: Auth; settings: AuthSettings }
  | { mode: "demo" }
  | { mode: "unavailable"; problem: string };

const cache = new WeakMap<object, ResolvedAuth>();
const reported = new Set<string>();

export function resolveAuth(): ResolvedAuth {
  const env = cloudflareEnv();
  if (!env) {
    if (process.env.AUTH_MODE === "server") return unavailable("Cloudflare bindings are not available on this host");
    return { mode: "demo" };
  }
  const hit = cache.get(env);
  if (hit) return hit;
  const read = readSettings(env);
  const resolved: ResolvedAuth = read.ok
    ? { mode: "server", auth: buildAuth(env, read.settings), settings: read.settings }
    : unavailable(read.problem);
  cache.set(env, resolved);
  return resolved;
}

function unavailable(problem: string): ResolvedAuth {
  if (!reported.has(problem)) {
    reported.add(problem);
    console.error(`[auth] Server sign-in is unavailable: ${problem}.`);
  }
  return { mode: "unavailable", problem };
}

export function toSessionUser(user: { email: string; name?: string | null; role?: unknown }): SessionUser {
  return { role: user.role === "teacher" ? "teacher" : "family", email: user.email, name: user.name ?? "" };
}

export async function getSessionUser(auth: Auth, headers: Headers): Promise<SessionUser | null> {
  const session = await auth.api.getSession({ headers });
  return session ? toSessionUser(session.user) : null;
}

/** What the sign-in pages need to render the right form: the mode and whether links go to the terminal. */
export function authUi(): { mode: AuthMode; delivery: EmailDelivery } {
  const resolved = resolveAuth();
  return { mode: resolved.mode, delivery: resolved.mode === "server" ? resolved.settings.delivery : "none" };
}
