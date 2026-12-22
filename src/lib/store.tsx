"use client";

import * as React from "react";
import { useSyncExternalStore } from "react";
import { seedState, STATE_VERSION } from "./fixtures";
import { ApiError } from "./api-error";
import { fetchAuthStatus, knownAuthMode } from "./auth-client";
import * as commands from "./commands";
import { emptyState } from "./empty-state";
import { clearBlobs } from "./files";
import type { AppState } from "./types";

/**
 * App state for every page. On the live site it comes from D1 through /api/v1/state and is only kept in
 * memory. On a demo host it is sample data in localStorage, and `mutate` imitates a server round trip.
 * Both run the same functions from `commands.ts`.
 */
const KEY = "alrawda:state";
const listeners = new Set<() => void>();
let state: AppState | null = null;
let recoveredFromCorruption = false;

function isValidState(v: unknown): v is AppState {
  if (!v || typeof v !== "object") return false;
  const s = v as Record<string, unknown>;
  const arrays = ["families", "learners", "cohorts", "enrollments", "codes", "lessons", "practices", "assignments", "attempts", "stories", "readingChecks", "marks", "reports", "joins", "attendance", "threads", "messages", "resources", "codeAttempts"];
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

const EMPTY = emptyState();

export function getState(): AppState {
  return state ?? EMPTY;
}

/* ---------------- Live state (D1) ---------------- */

const live = () => knownAuthMode() !== "demo";
let started: Promise<void> | null = null;
let loadError = false;
/** Goes up with every local change and every account change, so an older response is dropped. */
let version = 0;
let accountVersion = 0;
/** Changes run one after another, in the order they were made. */
let queue: Promise<unknown> = Promise.resolve();
let waiting = 0;

function receive(next: AppState) {
  // A classroom code is readable only when it is issued, so keep the ones shown on this page.
  state = { ...next, codes: getState().codes };
  loadError = false;
  emit();
}

class SignedOut extends ApiError {}

async function request<T>(init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch("/api/v1/state", { cache: "no-store", credentials: "same-origin", ...init });
  } catch {
    throw new ApiError("offline", "You’re offline. Nothing was sent. Try again when you’re connected.");
  }
  const body = (await res.json().catch(() => null)) as { data?: T; error?: { code: string; message: string; field?: string } } | null;
  if (res.ok && body?.data) return body.data;
  if (res.status === 401) throw new SignedOut("forbidden", "Your session ended. Sign in again.");
  const code = body?.error?.code;
  const known = code === "invalid" || code === "conflict" || code === "forbidden" || code === "rate_limited" ? code : "failed";
  throw new ApiError(known, (known !== "failed" && body?.error?.message) || "That didn’t go through. Your changes are still here. Try again.", body?.error?.field);
}

/** Loads the signed-in account's state from the server. Does nothing on a demo host. */
export async function refreshState(): Promise<AppState> {
  if (!live()) return getState();
  const v = version;
  try {
    // Signed out: nothing to show, which is not an error.
    const next = await request<AppState>().catch((e) => {
      if (e instanceof SignedOut) return emptyState();
      throw e;
    });
    if (v === version && !waiting) receive(next);
    return getState();
  } catch (e) {
    if (v === version && !state) {
      loadError = true;
      emit();
    }
    throw e;
  }
}

/** The signed-in account changed: drop everything loaded for the previous one, then load again. */
export function accountChanged() {
  if (!live()) return;
  version++;
  accountVersion++;
  state = null;
  loadError = false;
  emit();
  void refreshState().catch(() => undefined);
}

export function retryLoad() {
  started = null;
  loadError = false;
  emit();
  void ready();
}

/** Finds out which kind of host this is and loads the first state. Never rejects. */
export function ready(): Promise<void> {
  return (started ??= boot());
}

async function boot() {
  try {
    const mode = knownAuthMode() ?? (await fetchAuthStatus()).mode;
    if (mode === "demo") {
      state ??= load();
      return emit();
    }
  } catch {
    loadError = true;
    return emit();
  }
  localStorage.removeItem(KEY); // sample data left by an earlier version of the live site
  if (!state) await refreshState().catch(() => undefined);
}

function send<T>(name: string, args: unknown[]): Promise<T> {
  const account = accountVersion;
  waiting++;
  version++;
  const task = queue.then(async () => {
    try {
      if (account !== accountVersion) throw new ApiError("forbidden", "Your session ended. Sign in again.");
      const { result, state: next } = await request<{ result: T; state: AppState }>({
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, args }),
      });
      if (account === accountVersion && waiting === 1) receive(next);
      return result;
    } finally {
      waiting--;
    }
  });
  queue = task.catch(() => undefined);
  return task;
}

type Commands = typeof commands;
type Command = {
  [K in keyof Commands]: Commands[K] extends (d: AppState, ...args: infer A) => infer R ? ([A, R] extends [unknown[], unknown] ? K : never) : never;
}[keyof Commands];
type Args<K extends Command> = Commands[K] extends (d: AppState, ...args: infer A) => unknown ? A : never;
type Result<K extends Command> = Commands[K] extends (...args: never[]) => infer R ? R : never;
const command = <K extends Command>(name: K) => commands[name] as unknown as (d: AppState, ...args: Args<K>) => Result<K>;

/** Runs a command and resolves once it is saved. */
export function run<K extends Command>(name: K, args: Args<K>, opts: { key?: string; delay?: number } = {}): Promise<Result<K>> {
  if (!live()) return mutate((d) => command(name)(d, ...args), opts);
  if (opts.key && inflight.has(opts.key)) return inflight.get(opts.key) as Promise<Result<K>>;
  const p = send<Result<K>>(name, args);
  return opts.key ? track(opts.key, p) : p;
}

/** Runs a command on screen at once and saves it in the background. */
export function runNow<K extends Command>(name: K, args: Args<K>) {
  update((d) => void command(name)(d, ...args));
  if (live()) void send(name, args).catch(() => refreshState().catch(() => undefined));
}

function emit() {
  listeners.forEach((l) => l());
}

function commit(next: AppState) {
  state = next;
  if (live()) version++;
  else persist(next);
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
  void ready();
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY && !live()) {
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

/** null during server render, hydration and the first load, then the state. */
export function useAppState(): AppState | null {
  return useSyncExternalStore(subscribe, () => state, () => null);
}

/** True when the first load failed and there is nothing to show. */
export function useLoadError() {
  return useSyncExternalStore(subscribe, () => loadError, () => false);
}

/* ---------------- Simulated server ---------------- */

export { ApiError };

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const inflight = new Map<string, Promise<unknown>>();

/**
 * Run a mutation as if it went to the server. `key` de-duplicates rapid repeat
 * submissions (e.g. double-tapping Check or Submit) by returning the same promise.
 */
export function mutate<T>(fn: (draft: AppState) => T, opts: { key?: string; delay?: number } = {}): Promise<T> {
  if (opts.key && inflight.has(opts.key)) return inflight.get(opts.key) as Promise<T>;
  const p = (async () => {
    await ready();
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
  return opts.key ? track(opts.key, p) : p;
}

function track<T>(key: string, p: Promise<T>) {
  inflight.set(key, p);
  p.finally(() => inflight.delete(key)).catch(() => {});
  return p;
}

/** A deliberate refresh. The demo imitates one, including offline and injected failure. */
export async function readState(delay = 300) {
  if (live()) return refreshState();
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
  React.useEffect(() => void ready(), []);
  return <>{children}</>;
}
