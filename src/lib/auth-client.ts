"use client";

import { ApiError } from "./store";

/**
 * Browser side of the server sign-in (D1). See src/server/auth.ts for the modes:
 * `server` on Cloudflare, `demo` (fixture sign-in) on plain Node hosts, `unavailable` when misconfigured.
 */
export type AuthMode = "server" | "demo" | "unavailable";
/** `log`: codes go to the local terminal. `smtp`: real email. `none`: code requests answer 503. */
export type EmailDelivery = "log" | "none" | "smtp";
export interface ServerUser {
  role: "family" | "teacher";
  email: string;
  name: string;
}
export interface AuthStatus {
  mode: AuthMode;
  delivery: EmailDelivery;
  user: ServerUser | null;
}
/** What the server-rendered sign-in pages pass to the forms. */
export type AuthUi = Pick<AuthStatus, "mode" | "delivery">;

/** The deployment's mode never changes while a page is open, so it is remembered after the first answer. */
let knownMode: AuthMode | null = null;
export const knownAuthMode = () => knownMode;

export async function fetchAuthStatus(): Promise<AuthStatus> {
  let res: Response;
  try {
    res = await fetch("/api/v1/session", { cache: "no-store", credentials: "same-origin" });
  } catch {
    throw new ApiError("offline", "We couldn’t reach Al Rawda. Check your connection and try again.");
  }
  if (!res.ok) throw new ApiError("failed", "We couldn’t check your sign-in. Try again.");
  const { data } = (await res.json()) as { data: AuthStatus };
  knownMode = data.mode;
  return data;
}

type AuthActions = {
  request: { sent: boolean };
  password: ServerUser;
  verify: ServerUser;
  recovery: { proof: string };
  reset: ServerUser;
};

export async function authenticate<T extends keyof AuthActions>(
  action: T, email: string,
  fields: { password?: string; confirmPassword?: string; code?: string; proof?: string; purpose?: "setup" | "recovery" } = {},
): Promise<AuthActions[T]> {
  const res = await fetch("/api/v1/auth/" + (action === "recovery" ? "verify" : action), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, ...fields }),
  });
  if (res.status === 401) throw new ApiError("invalid", "Incorrect email or password.");
  if (res.status === 409) throw new ApiError("conflict", "An account can’t be created with this email. Sign in, or use Forgot password.");
  if (res.status === 429) throw new ApiError("rate_limited", "Too many attempts. Try again in 15 minutes.");
  if (res.status === 422) throw new ApiError("invalid", "Invalid or expired code. Request a new code and try again.");
  if (!res.ok) throw new ApiError("failed", "Sign-in isn’t available right now. Try again later.");
  return ((await res.json()) as { data: AuthActions[T] }).data;
}

const END_FAILED = {
  sign_out: "You’re still signed in. We couldn’t end your session on the server. Check your connection, then try again.",
  handoff:
    "The classroom didn’t open. We couldn’t sign the adult account out of this device first. Check your connection, then try again.",
} as const;

/**
 * Revokes this browser's server session and resolves only when the server confirms (204). Callers wait
 * for it before changing the browser session, so on failure nothing has changed and the ApiError
 * explains what to do. On a demo host (no server sessions) the server answers 204 straight away.
 */
export async function endServerSession(purpose: keyof typeof END_FAILED, learner?: string, code?: string) {
  if (knownMode === "demo") return;
  let res: Response;
  try {
    res = await fetch("/api/v1/session", {
      method: "DELETE",
      headers: code ? { "x-classroom-code": code } : learner ? { "x-classroom-learner": learner } : {},
      credentials: "same-origin",
      cache: "no-store",
    });
  } catch {
    throw new ApiError("offline", END_FAILED[purpose]);
  }
  if (code && [422, 429].includes(res.status))
    throw new ApiError("invalid", "This classroom code is invalid or expired. Ask your parent or guardian for a new code.");
  if (res.status !== 204) throw new ApiError("failed", END_FAILED[purpose]);
  return res.headers.get("x-classroom-learner");
}
