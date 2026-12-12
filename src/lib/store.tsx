"use client";

import * as React from "react";
import { useSyncExternalStore } from "react";
import { seedState, STATE_VERSION } from "./fixtures";
import { clearBlobs } from "./files";
import type { AppState } from "./types";

/**
 * Frontend fixture store. All demo domain state (enrollments, codes, lessons,
 * stories, progress, feedback) lives in localStorage so it survives reloads and
 * role switches. Mutations go through `mutate`, which simulates a server round
 * trip (latency, offline and injected failures) and only commits on success.
 */
const KEY = "alrawda:state";
const listeners = new Set<() => void>();
let state: AppState | null = null;
let recoveredFromCorruption = false;

function isValidState(v: unknown): v is AppState {
  if (!v || typeof v !== "object") return false;
  const s = v as Record<string, unknown>;
  const arrays = ["families", "learners", "cohorts", "enrollments", "codes", "lessons", "practices", "assignments", "attempts", "stories", "readingChecks", "marks", "reports", "joins", "attendance", "threads", "messages", "resources", "magicLinks", "codeAttempts"];
  return (
    s.version === STATE_VERSION &&
    typeof s.seededOn === "string" &&
    arrays.every((k) => Array.isArray(s[k])) &&
    typeof s.progress === "object" &&
    typeof s.drafts === "object" &&
    typeof s.demo === "object"
  );
}

function persist(s: AppState) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* storage full or blocked: keep in memory for this session */
  }
}

function load(): AppState {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (isValidState(parsed)) return parsed;
      recoveredFromCorruption = true;
    }
  } catch {
    recoveredFromCorruption = true;
  }
  const fresh = seedState();
  persist(fresh);
  return fresh;
}

export function getState(): AppState {
  if (!state) state = load();
  return state;
}

function emit() {
  listeners.forEach((l) => l());
}

function commit(next: AppState) {
  state = next;
  persist(next);
  emit();
}

/** Synchronous local update (UI-only drafts such as an unchecked selection). */
export function update(fn: (draft: AppState) => void) {
  const draft = structuredClone(getState());
  fn(draft);
  commit(draft);
}

export function resetDemo() {
  clearBlobs().catch(() => undefined);
  const fresh = seedState();
  recoveredFromCorruption = false;
  commit(fresh);
}

export function wasRecovered() {
  return recoveredFromCorruption;
}

function subscribe(l: () => void) {
  listeners.add(l);
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY) {
      state = load();
      emit();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(l);
    window.removeEventListener("storage", onStorage);
  };
}

/** null during server render / hydration, then the live state. */
export function useAppState(): AppState | null {
  return useSyncExternalStore(subscribe, getState, () => null);
}

/* ---------------- Simulated server ---------------- */

export class ApiError extends Error {
  constructor(
    public code: "offline" | "failed" | "invalid" | "conflict" | "forbidden" | "rate_limited",
    message: string,
    public field?: string,
  ) {
    super(message);
  }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const inflight = new Map<string, Promise<unknown>>();

/**
 * Run a mutation as if it went to the server. `key` de-duplicates rapid repeat
 * submissions (e.g. double-tapping Check or Submit) by returning the same promise.
 */
export function mutate<T>(fn: (draft: AppState) => T, opts: { key?: string; delay?: number } = {}): Promise<T> {
  if (opts.key && inflight.has(opts.key)) return inflight.get(opts.key) as Promise<T>;
  const p = (async () => {
    await sleep(opts.delay ?? 320);
    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      throw new ApiError("offline", "You’re offline. Nothing was sent. Try again when you’re connected.");
    }
    if (getState().demo.failNext) {
      update((d) => {
        d.demo.failNext = false;
      });
      throw new ApiError("failed", "That didn’t go through. Your changes are still here. Try again.");
    }
    const draft = structuredClone(getState());
    const result = fn(draft); // throws ApiError for validation/conflict without committing
    commit(draft);
    return result;
  })();
  if (opts.key) {
    inflight.set(opts.key, p);
    p.finally(() => inflight.delete(opts.key!)).catch(() => {});
  }
  return p;
}

/** Simulated read (status refresh, optional summaries). Honors offline and injected failure. */
export async function simulateRead(delay = 300) {
  await sleep(delay);
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    throw new ApiError("offline", "You’re offline. Showing the last loaded information.");
  }
  if (getState().demo.failNext) {
    update((d) => {
      d.demo.failNext = false;
    });
    throw new ApiError("failed", "This couldn’t load right now.");
  }
  return getState();
}

export function StoreProvider({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
