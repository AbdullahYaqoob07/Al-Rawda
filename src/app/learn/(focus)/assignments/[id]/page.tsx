"use client";

import { useTranslation } from "react-i18next";
import { useParams } from "next/navigation";
import { useLearnerData } from "@/components/learn/use-learner-data";
import { AssignmentView } from "@/components/learn/assignment-view";
import { AccessScreen, LinkButton, useDocumentTitle } from "@/components/shared/states";
import { assignmentOpen } from "@/lib/selectors";

export default function AssignmentPage() {
  const { t: translate } = useTranslation();
  const { id } = useParams<{ id: string }>();
  const { state, learner, cohort, today } = useLearnerData();
  const assignment = state.assignments.find((a) => a.id === id);
  const lesson = assignment ? state.lessons.find((l) => l.id === assignment.lessonId) : undefined;
  const ok = assignment && lesson && assignmentOpen(state, assignment.id, cohort.id, today);
  useDocumentTitle(assignment ? assignment.title : "Assignment unavailable");

  if (!ok) {
    return (
      <main id="main" tabIndex={-1} className="grid min-h-dvh place-items-center p-4">
        <AccessScreen tone="missing" title={translate("This assignment isn’t available yet")} actions={<><LinkButton href="/learn">{translate("Back to classroom")}</LinkButton><LinkButton href="/learn/progress" variant="secondary">{translate("Progress")}</LinkButton></>}>
          <p>{translate("It opens on the day of its lesson. If you followed an old link, it may have moved.")}</p>
        </AccessScreen>
      </main>
    );
  }
  return <AssignmentView key={assignment.id} state={state} assignment={assignment} lesson={lesson} learnerId={learner.id} today={today} />;
}
