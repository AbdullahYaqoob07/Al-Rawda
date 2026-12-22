import { update } from "./store";
import { knownAuthMode } from "./auth-client";
import { newCohort } from "./cohorts";
import type { Cohort } from "./types";

// Enrollment and seat counts still live in the browser. Preserve them across refreshes.
function merge(cohorts: Cohort[]) {
  update((draft) => {
    const ids = new Set(draft.cohorts.map((c) => c.id));
    draft.cohorts.push(...cohorts.filter((c) => !ids.has(c.id)));
  });
}

export async function loadCohorts(signal: AbortSignal) {
  const res = await fetch("/api/v1/cohorts", { signal, cache: "no-store" });
  if (!res.ok) throw new Error();
  const { data } = (await res.json()) as { data: Cohort[] };
  if (!signal.aborted) merge(data);
}

export async function createCohort(input: Parameters<typeof newCohort>[0]) {
  if (knownAuthMode() === "demo") return merge([newCohort(input)]);
  const res = await fetch("/api/v1/cohorts", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  if (!res.ok) throw new Error();
  const { data } = (await res.json()) as { data: Cohort };
  merge([data]);
}
