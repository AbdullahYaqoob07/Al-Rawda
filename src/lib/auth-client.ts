"use client";

import { ApiError } from "./store";

/**
 * Browser side of the server sign-in (Better Auth on D1). See src/server/auth.ts for the modes:
 * `server` on Cloudflare, `demo` (fixture sign-in) on plain Node hosts, `unavailable` when misconfigured.
 */
export type AuthMode = "server" | "demo" | "unavailable";
/** `log`: links go to the local terminal. `better-auth`: real email. `none`: link requests answer 503. */
export type EmailDelivery = "log" | "none" | "better-auth";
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

export async function requestSignInLink(role: "teacher" | "family", email: string, next: string) {
  let res: Response;
  try {
    res = await fetch("/api/auth/sign-in/magic-link", {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: email.trim().toLowerCase(), metadata: { role, next } }),
    });
  } catch {
    throw new ApiError("offline", "You’re offline. Nothing was sent. Try again when you’re connected.");
  }
  if (res.status === 429) {
    throw new ApiError("rate_limited", "Too many sign-in links were requested. Wait a few minutes, then try again.");
  }
  if (res.status === 503) throw new ApiError("failed", "Sign-in emails can’t be sent right now. Try again later.");
  if (!res.ok) throw new ApiError("failed", "We couldn’t send the link. Try again.");
}

/** Resolves with the signed-in adult, or null when the link is invalid, used or expired. */
export async function verifySignInLink(token: string): Promise<ServerUser | null> {
  if (!token) return null;
  const res = await fetch("/api/v1/auth/verify", {
    method: "POST",
    credentials: "same-origin",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ token }),
  });
  if (res.status === 422) return null;
  if (!res.ok) throw new ApiError("failed", "We couldn’t check the link. Try again.");
  return ((await res.json()) as { data: ServerUser }).data;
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
export async function endServerSession(purpose: keyof typeof END_FAILED) {
  if (knownMode === "demo") return;
  let res: Response;
  try {
    res = await fetch("/api/v1/session", { method: "DELETE", credentials: "same-origin", cache: "no-store" });
  } catch {
    throw new ApiError("offline", END_FAILED[purpose]);
  }
  if (res.status !== 204) throw new ApiError("failed", END_FAILED[purpose]);
}
