"use client";

import { useTranslation } from "react-i18next";
import { PageHeading, useDocumentTitle } from "@/components/shared/states";
import { useLearnerData } from "@/components/learn/use-learner-data";
import { FeedbackCards, getPrimaryAction, GradesCard, PrimaryActionCard, StoryCard, TrackCard, UpcomingClassCard } from "@/components/learn/learn-cards";
import { formatYmd } from "@/lib/dates";
import { useNow } from "@/lib/use-now";

export default function LearnerHomePage() {
  const { t: translate } = useTranslation();
  useDocumentTitle("Classroom");
  const { state, learner, cohort, progress, today } = useLearnerData();
  const now = useNow(30_000);
  const action = getPrimaryAction(translate, state, learner.id, cohort, progress, today, now);

  return (
    <>
      <PageHeading eyebrow={formatYmd(today)}>{translate("Assalamu alaikum, {{name}}", { name: learner.displayName })}</PageHeading>
      <PrimaryActionCard action={action} learnerId={learner.id} now={now} />
      <FeedbackCards state={state} learnerId={learner.id} />
      <div className="stagger grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        <UpcomingClassCard state={state} cohort={cohort} learnerId={learner.id} now={now} />
        <GradesCard state={state} learnerId={learner.id} />
        <StoryCard state={state} cohort={cohort} progress={progress} today={today} />
      </div>
      <section aria-labelledby="tracks-h" className="flex flex-col gap-3">
        <h2 id="tracks-h" className="font-display text-[24px] font-semibold">
          {translate("Your subjects")}
        </h2>
        <div className="stagger grid grid-cols-1 gap-4 md:grid-cols-2">
          <TrackCard state={state} track="arabic" cohort={cohort} progress={progress} today={today} />
          <TrackCard state={state} track="quran" cohort={cohort} progress={progress} today={today} />
        </div>
      </section>
    </>
  );
}
