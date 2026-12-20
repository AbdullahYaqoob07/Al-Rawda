import { sendEmail } from "@better-auth/infra/email";

/**
 * Sign-in emails through Better Auth Infrastructure (`AUTH_EMAIL_DELIVERY=better-auth`), using only the
 * `@better-auth/infra/email` sender and its `magic-link` template. Of the `dash()` plugin, only the ownership
 * check is mounted, on a separate instance (src/server/dash-validate.ts); its analytics and admin endpoints
 * are not installed.
 *
 * The library falls back to `process.env.BETTER_AUTH_API_KEY` and `process.env.BETTER_AUTH_API_URL` when no
 * config is passed. On a Worker, OpenNext fills `process.env` from any `.env*` file bundled into the build,
 * so both are always passed here: the key from the Worker secret binding (checked by `readApiKey`, so it is
 * never empty) and the fixed API origin below.
 *
 * This file must stay plain erasable TypeScript with no `@/` imports: scripts/email-delivery.test.mts loads
 * it directly in Node.
 */

/** Better Auth Infrastructure's API origin. Fixed, so no setting can send the key or a link anywhere else. */
export const BETTER_AUTH_EMAIL_API = "https://dash.better-auth.com";
const SEND_TIMEOUT_MS = 5000;
/** Printable ASCII without spaces, the only thing that can go in an Authorization header. */
const API_KEY_SHAPE = /^[\x21-\x7e]{16,512}$/;

/** The trimmed Worker secret, or null when it is missing or malformed. Callers must never print the value. */
export function readApiKey(raw: string | undefined): string | null {
  const key = (raw ?? "").trim();
  return API_KEY_SHAPE.test(key) ? key : null;
}

export interface MagicLinkEmail {
  to: string;
  /** `https://<own origin>/sign-in/verify?next=…#token=…` */
  link: URL;
  appName: string;
  expiresInMinutes: number;
}

export type SendOutcome = { sent: true } | { sent: false; reason: string };

/**
 * Sends one sign-in email. Never throws and never logs: on failure it returns a reason with the link, the
 * token, the API key and the address removed, safe to write to the Worker log.
 */
export async function sendMagicLinkEmail(apiKey: string, email: MagicLinkEmail): Promise<SendOutcome> {
  const link = email.link.toString();
  const token = new URLSearchParams(email.link.hash.slice(1)).get("token") ?? "";
  const failed = (message: string): SendOutcome => ({ sent: false, reason: redact(message, [link, token, apiKey, email.to]) });

  if (email.link.protocol !== "https:") return failed("refused a sign-in link that isn't https");
  if (!readApiKey(apiKey)) return failed("no usable API key");
  try {
    const result = await sendEmail(
      {
        template: "magic-link",
        to: email.to,
        variables: { magicLink: link, userEmail: email.to, appName: email.appName, expirationMinutes: String(email.expiresInMinutes) },
      },
      { apiKey, apiUrl: BETTER_AUTH_EMAIL_API, apiOptions: { timeout: SEND_TIMEOUT_MS } },
    );
    return result.success ? { sent: true } : failed(result.error || "the email API refused the request");
  } catch (e) {
    return failed(e instanceof Error ? e.message : "the email API request failed");
  }
}

function redact(message: string, secrets: string[]) {
  let text = message;
  for (const secret of secrets) if (secret) text = text.split(secret).join("[redacted]");
  return text.replace(/[\u0000-\u001f\u007f]+/g, " ").slice(0, 200);
}
