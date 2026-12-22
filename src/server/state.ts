import { emptyState } from "@/lib/empty-state";
import { cohortToday } from "@/lib/dates";
import { visibleResources } from "@/lib/materials";
import { governingEnrollment, isStoryLive } from "@/lib/selectors";
import type { AppState, Cohort, Resource } from "@/lib/types";
import type { Account, Auth } from "./auth";

/**
 * App state in D1. Each record is one row of `records` holding JSON, tagged with the family it belongs to
 * ('' for lessons, stories and other shared content). A family or student request reads only its own rows
 * and the shared ones, so another family's data never reaches the code that handles it.
 */
const LISTS = {
  families: (x: AppState["families"][number]) => x.id,
  learners: (x: AppState["learners"][number]) => x.id,
  enrollments: (x: AppState["enrollments"][number]) => x.id,
  lessons: (x: AppState["lessons"][number]) => x.id,
  practices: (x: AppState["practices"][number]) => x.id,
  assignments: (x: AppState["assignments"][number]) => x.id,
  stories: (x: AppState["stories"][number]) => x.id,
  attempts: (x: AppState["attempts"][number]) => x.id,
  marks: (x: AppState["marks"][number]) => x.id,
  reports: (x: AppState["reports"][number]) => x.id,
  joins: (x: AppState["joins"][number]) => `${x.lessonId}:${x.learnerId}`,
  attendance: (x: AppState["attendance"][number]) => `${x.lessonId}:${x.learnerId}`,
  threads: (x: AppState["threads"][number]) => x.id,
  messages: (x: AppState["messages"][number]) => x.id,
} as const;
const MAPS = ["progress", "drafts"] as const;
type ListType = keyof typeof LISTS;
type Row = { type: string; id: string; family: string; data: string };
type Entry = { type: string; id: string; family: string; data: string };

const SEATED = "('pending','confirmed','needs_action')";

export interface Loaded {
  state: AppState;
  revision: number;
  before: Map<string, Entry>;
  lastReference: number;
}

export async function loadState(auth: Auth, user: Account): Promise<Loaded> {
  const { db } = auth;
  const rows =
    user.role === "teacher"
      ? db.prepare("SELECT type,id,family,data FROM records ORDER BY rowid")
      : db.prepare("SELECT type,id,family,data FROM records WHERE family IN ('',?) ORDER BY rowid").bind(user.id);
  // One batch is one transaction, so the revision and the rows belong together.
  const [rev, records, seats, cohorts, materials, reference] = await db.batch<Record<string, unknown>>([
    db.prepare("SELECT revision FROM records_revision"),
    rows,
    db.prepare(
      `SELECT json_extract(data,'$.cohortId') cohort, COUNT(*) taken FROM records
       WHERE type='enrollments' AND json_extract(data,'$.status') IN ${SEATED} GROUP BY 1`,
    ),
    db.prepare("SELECT details FROM cohorts ORDER BY rowid"),
    db.prepare("SELECT resource FROM materials ORDER BY rowid DESC"),
    db.prepare("SELECT MAX(CAST(substr(json_extract(data,'$.reference'),4) AS INTEGER)) n FROM records WHERE type='enrollments'"),
  ]);

  const state = emptyState();
  const before = new Map<string, Entry>();
  for (const row of records.results as unknown as Row[]) {
    before.set(`${row.type}/${row.id}`, row);
    const value = JSON.parse(row.data);
    if (row.type in LISTS) (state[row.type as ListType] as unknown[]).push(value);
    else if ((MAPS as readonly string[]).includes(row.type)) state[row.type as "progress"][row.id] = value;
  }
  if (user.role === "family" && !state.families.some((f) => f.id === user.id)) {
    state.families.push({ id: user.id, adultName: user.name, email: user.email, createdAt: new Date().toISOString() });
  }
  const taken = new Map(seats.results.map((r) => [r.cohort as string, r.taken as number]));
  state.cohorts = cohorts.results.map((r) => {
    const c = JSON.parse(r.details as string) as Cohort;
    const seatsTaken = taken.get(c.id) ?? 0;
    return { ...c, seatsTaken, status: c.status === "open" && seatsTaken >= c.capacity ? "full" : c.status };
  });
  state.resources = materials.results.map((r) => JSON.parse(r.resource as string) as Resource);
  return { state, before, revision: rev.results[0].revision as number, lastReference: Math.max(1060, Number(reference.results[0]?.n) || 0) };
}

function entries(state: AppState): Map<string, Entry> {
  const familyOf = new Map(state.learners.map((l) => [l.id, l.familyId]));
  const threadFamily = new Map(state.threads.map((t) => [t.id, t.familyId]));
  const owner = (type: string, id: string, x: Record<string, string>): string | undefined => {
    if (["lessons", "practices", "assignments", "stories"].includes(type)) return "";
    if (type === "families") return id;
    if (type === "messages") return threadFamily.get(x.threadId);
    if (type === "progress") return familyOf.get(id);
    if (type === "drafts") return familyOf.get(id.split(":")[0]);
    return x.familyId ?? familyOf.get(x.learnerId);
  };
  const out = new Map<string, Entry>();
  const add = (type: string, id: string, value: unknown) => {
    const family = owner(type, id, value as Record<string, string>);
    if (family !== undefined) out.set(`${type}/${id}`, { type, id, family, data: JSON.stringify(value) });
  };
  for (const [type, key] of Object.entries(LISTS)) for (const x of state[type as ListType]) add(type, (key as (v: unknown) => string)(x), x);
  for (const type of MAPS) for (const [id, x] of Object.entries(state[type])) add(type, id, x);
  return out;
}

/** Writes what changed. Returns false, having written nothing, if someone else saved since the load. */
export async function saveState(auth: Auth, loaded: Loaded): Promise<boolean> {
  const { db } = auth;
  const { state, before, revision } = loaded;
  // References are numbered from every enrollment, not only the ones this request could read.
  let next = loaded.lastReference;
  for (const e of state.enrollments) if (!before.has(`enrollments/${e.id}`)) e.reference = `AR-${++next}`;

  const after = entries(state);
  const writes: D1PreparedStatement[] = [];
  for (const [key, e] of after) {
    if (before.get(key)?.data === e.data) continue;
    writes.push(
      db
        .prepare("INSERT INTO records(type,id,family,data) VALUES(?,?,?,?) ON CONFLICT(type,id) DO UPDATE SET data=excluded.data WHERE family=excluded.family")
        .bind(e.type, e.id, e.family, e.data),
    );
  }
  for (const [key, e] of before) if (!after.has(key)) writes.push(db.prepare("DELETE FROM records WHERE type=? AND id=?").bind(e.type, e.id));
  if (!writes.length) return true;
  try {
    // Setting NULL breaks the NOT NULL rule, which rolls the whole batch back when the revision has moved.
    await db.batch([
      db.prepare("UPDATE records_revision SET revision=CASE WHEN revision=? THEN revision+1 END WHERE id=1").bind(revision),
      ...writes,
    ]);
    return true;
  } catch (error) {
    if (String(error).includes("NOT NULL constraint failed: records_revision")) return false;
    throw error;
  }
}

/** The part of the state this account may see. */
export function scopeState(s: AppState, user: Account): AppState {
  if (user.role === "teacher") return s;
  const mine = s.learners.filter((l) => l.familyId === user.id && (!user.learner || l.id === user.learner));
  const ids = new Set(mine.map((l) => l.id));
  const active = mine.map((l) => governingEnrollment(s, l.id)).filter((e) => e?.status === "confirmed");
  const cohorts = new Set(active.map((e) => e!.cohortId));
  const lessons = s.lessons.filter((l) => l.status === "published" && cohorts.has(l.cohortId));
  const lessonIds = new Set(lessons.map((l) => l.id));
  const today = cohortToday();
  const own = <T extends { learnerId: string }>(list: T[]) => list.filter((x) => ids.has(x.learnerId));
  const resources = new Map(mine.flatMap((l) => visibleResources(s, l.id).map((v) => [v.resource.id, v.resource] as const)));
  const child = !!user.learner;
  return {
    ...emptyState(),
    families: s.families.filter((f) => f.id === user.id).map((f) => (child ? { ...f, adultName: "", email: "" } : f)),
    learners: mine,
    cohorts: child ? s.cohorts.filter((c) => cohorts.has(c.id)) : s.cohorts,
    enrollments: own(s.enrollments).map((e) => (child ? { ...e, accessNote: "" } : e)),
    lessons,
    practices: s.practices.filter((p) => lessonIds.has(p.lessonId)),
    assignments: s.assignments.filter((a) => lessonIds.has(a.lessonId)),
    stories: s.stories.filter((st) => cohorts.has(st.cohortId) && isStoryLive(st, today)),
    attempts: own(s.attempts),
    drafts: Object.fromEntries(Object.entries(s.drafts).filter(([k]) => ids.has(k.split(":")[0]))),
    progress: Object.fromEntries(Object.entries(s.progress).filter(([k]) => ids.has(k))),
    marks: own(s.marks),
    reports: own(s.reports),
    joins: own(s.joins),
    attendance: own(s.attendance),
    threads: child ? [] : s.threads.filter((t) => t.familyId === user.id),
    messages: child ? [] : s.messages,
    resources: [...resources.values()],
  };
}

export async function confirmedLearner(auth: Auth, user: Account, learner: string) {
  const { state } = await loadState(auth, user);
  return state.learners.some((l) => l.id === learner && l.familyId === user.id) && governingEnrollment(state, learner)?.status === "confirmed";
}
