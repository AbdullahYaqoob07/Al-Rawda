"use client";

import { useSyncExternalStore } from "react";
import type { Session } from "./types";

/**
 * Demo session lives in a first-party cookie so the Next proxy can gate direct
 * links before render. It is a frontend fixture, not real authentication.
 */
export const SESSION_COOKIE = "alr_session";
const listeners = new Set<() => void>();
let cachedRaw: string | null | undefined;
let cached: Session | null = null;

function readCookie(): string | null {
  const m = document.cookie.match(new RegExp(`(?:^|; )${SESSION_COOKIE}=([^;]*)`));
  return m ? m[1] : null;
}

export function parseSession(raw: string | null | undefined): Session | null {
  if (!raw) return null;
  try {
    const v = JSON.parse(decodeURIComponent(raw));
    if (v?.role === "teacher" && typeof v.email === "string") return v;
    if (v?.role === "family" && typeof v.familyId === "string") return v;
    if (v?.role === "student" && typeof v.learnerId === "string") return v;
  } catch {
    /* ignore malformed cookie */
  }
  return null;
}

export function getSession(): Session | null {
  if (typeof document === "undefined") return null;
  const raw = readCookie();
  if (raw !== cachedRaw) {
    cachedRaw = raw;
    cached = parseSession(raw);
  }
  return cached;
}

export function setSession(s: Session | null) {
  if (s) {
    document.cookie = `${SESSION_COOKIE}=${encodeURIComponent(JSON.stringify(s))}; Path=/; SameSite=Lax; Max-Age=${60 * 60 * 12}`;
  } else {
    document.cookie = `${SESSION_COOKIE}=; Path=/; SameSite=Lax; Max-Age=0`;
  }
  listeners.forEach((l) => l());
}

function subscribe(l: () => void) {
  listeners.add(l);
  const onFocus = () => l();
  window.addEventListener("focus", onFocus);
  return () => {
    listeners.delete(l);
    window.removeEventListener("focus", onFocus);
  };
}

/** undefined while hydrating (server render), then Session | null. */
export function useSession(): Session | null | undefined {
  return useSyncExternalStore(subscribe, getSession, () => undefined);
}
