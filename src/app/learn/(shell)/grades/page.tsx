"use client";

import { useTranslation } from "react-i18next";
import { PageHeading, useDocumentTitle } from "@/components/shared/states";
import { useLearnerData } from "@/components/learn/use-learner-data";
import { GradesView } from "@/components/grades/grades-view";

export default function LearnerGradesPage() {
  const { t: translate } = useTranslation();
  useDocumentTitle("Grades");
  const { state, learner, cohort, today } = useLearnerData();
  return (
    <>
      <PageHeading eyebrow={translate("Reports and marks")} description={translate("Only you, your parent or guardian and your teacher can see your grades.")}>
        {translate("Grades")}
      </PageHeading>
      <GradesView state={state} learner={learner} cohort={cohort} today={today} audience="learner" />
    </>
  );
}
