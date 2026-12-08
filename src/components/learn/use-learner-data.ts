"use client";

import { useLearner } from "@/components/shell/guard";
import { cohortToday } from "@/lib/dates";
import { learnerCohort, progressOf } from "@/lib/selectors";

export function useLearnerData() {
  const { state, learner } = useLearner();
  const cohort = learnerCohort(state, learner.id)!;
  const progress = progressOf(state, learner.id);
  const today = cohortToday();
  return { state, learner, cohort, progress, today };
}
