"use client";

import { PageHeading, useDocumentTitle } from "@/components/shared/states";
import { useLearnerData } from "@/components/learn/use-learner-data";
import { GradesView } from "@/components/grades/grades-view";

export default function LearnerGradesPage() {
  useDocumentTitle("Grades");
  const { state, learner, cohort, today } = useLearnerData();
  return (
    <>
      <PageHeading eyebrow="Reports and marks" description="Only you, your parent or guardian and your teacher can see your grades.">
        Grades
      </PageHeading>
      <GradesView state={state} learner={learner} cohort={cohort} today={today} audience="learner" />
    </>
  );
}
