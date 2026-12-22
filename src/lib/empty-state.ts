import type { AppState } from "./types";


export function emptyState(): AppState {
  return {
    version: 0,
    seededOn: "",
    families: [],
    learners: [],
    cohorts: [],
    enrollments: [],
    codes: [],
    lessons: [],
    practices: [],
    assignments: [],
    attempts: [],
    drafts: {},
    stories: [],
    progress: {},
    readingChecks: [],
    marks: [],
    reports: [],
    joins: [],
    attendance: [],
    threads: [],
    messages: [],
    resources: [],
    codeAttempts: [],
    demo: { failNext: false },
  };
}
