"use client";

import { useTranslation } from "react-i18next";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useLearnerData } from "@/components/learn/use-learner-data";
import { PracticePlayer } from "@/components/learn/practice-player";
import { FocusHeader } from "@/components/shell/workspace-shell";
import { AccessScreen, LinkButton, useDocumentTitle } from "@/components/shared/states";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export default function PracticePage() {
  const { t: translate } = useTranslation();
  const { id } = useParams<{ id: string }>();
  const { state, learner, cohort, progress, today } = useLearnerData();
  const practice = state.practices.find((p) => p.id === id);
  const lesson = practice ? state.lessons.find((l) => l.id === practice.lessonId) : undefined;
  const available = practice && lesson && lesson.cohortId === cohort.id && lesson.status === "published" && lesson.date <= today;
  useDocumentTitle(practice ? "Practice: {{title}}" : "Practice unavailable", { title: practice?.title });

  if (!practice || !lesson || !available) {
    return (
      <main id="main" tabIndex={-1} className="grid min-h-dvh place-items-center p-4">
        <AccessScreen tone="missing" title={translate("This practice isn’t available")} actions={<><LinkButton href="/learn/arabic">{translate("Go to Arabic")}</LinkButton><LinkButton href="/learn" variant="secondary">{translate("Back to classroom")}</LinkButton></>}>
          <p>{translate("It may not be released yet, or the link may be out of date.")}</p>
        </AccessScreen>
      </main>
    );
  }

  return (
    <div className="flex min-h-dvh flex-col">
      <FocusHeader
        back={
          <Link href={`/learn/lessons/${lesson.id}?from=arabic`} className={cn(buttonVariants({ variant: "secondary" }), "min-h-12")}>
            {translate("Save and exit")}
          </Link>
        }
        title={translate("{{title}} · Arabic practice", { title: practice.title })}
        right={<span className="text-sm text-muted-foreground" aria-live="polite">{translate("Saved automatically")}</span>}
      />
      <main id="main" tabIndex={-1} className="flex-1 px-4 py-6 pb-[calc(24px+env(safe-area-inset-bottom))] sm:px-6 lg:py-10">
        <PracticePlayer learnerId={learner.id} practice={practice} lesson={lesson} progress={progress.practice[practice.id]} />
      </main>
    </div>
  );
}
