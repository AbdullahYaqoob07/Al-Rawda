"use client";

import { useTranslation } from "react-i18next";
import { PageHeading, useDocumentTitle } from "@/components/shared/states";
import { useLearnerData } from "@/components/learn/use-learner-data";
import { NextClassPanel, WeeklySchedule } from "@/components/learn/class-schedule";
import { AttendanceHistory } from "@/components/attendance/attendance-history";
import { useNow } from "@/lib/use-now";

export default function LearnerSchedulePage() {
  const { t: translate } = useTranslation();
  useDocumentTitle("Schedule");
  const { state, learner, cohort, today } = useLearnerData();
  const now = useNow(30_000);
  return (
    <>
      <PageHeading description={translate("Classes take place on Google Meet. Join class unlocks 10 minutes before the start.")}>
        {translate("Schedule")}
      </PageHeading>
      <NextClassPanel state={state} cohort={cohort} learnerId={learner.id} now={now} />
      <WeeklySchedule state={state} cohort={cohort} learnerId={learner.id} now={now} today={today} />
      <AttendanceHistory state={state} learner={learner} cohortId={cohort.id} now={now} audience="learner" />
    </>
  );
}
