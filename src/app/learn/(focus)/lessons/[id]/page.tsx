"use client";

import { useParams, useSearchParams } from "next/navigation";
import { useLearnerData } from "@/components/learn/use-learner-data";
import { LessonView } from "@/components/learn/lesson-view";
import { FocusHeader } from "@/components/shell/workspace-shell";
import { AccessScreen, LinkButton, useDocumentTitle } from "@/components/shared/states";

export default function LessonPage() {
  const { id } = useParams<{ id: string }>();
  const from = useSearchParams().get("from");
  const { state, learner, cohort, progress, today } = useLearnerData();
  const lesson = state.lessons.find((l) => l.id === id && l.cohortId === cohort.id && l.status === "published");
  useDocumentTitle(lesson ? lesson.title : "Lesson unavailable");
  const back = from === "arabic" ? { href: "/learn/arabic", label: "Arabic" } : from === "quran" ? { href: "/learn/quran", label: "Qur’an" } : lesson ? { href: lesson.track === "arabic" ? "/learn/arabic" : "/learn/quran", label: lesson.track === "arabic" ? "Arabic" : "Qur’an" } : { href: "/learn", label: "Classroom" };

  if (!lesson) {
    return (
      <main id="main" tabIndex={-1} className="grid min-h-dvh place-items-center p-4">
        <AccessScreen tone="missing" title="This lesson isn’t available" actions={<><LinkButton href="/learn/arabic">Arabic lessons</LinkButton><LinkButton href="/learn/quran" variant="secondary">Qur’an lessons</LinkButton></>}>
          <p>It may not be published yet, or the link may be out of date.</p>
        </AccessScreen>
      </main>
    );
  }
  return (
    <div className="flex min-h-dvh flex-col">
      <FocusHeader back={back} title={lesson.title} />
      <main id="main" tabIndex={-1} className="flex-1 px-4 py-6 sm:px-6 lg:px-10 lg:py-10">
        <LessonView state={state} lesson={lesson} progress={progress} today={today} learnerId={learner.id} />
      </main>
    </div>
  );
}
