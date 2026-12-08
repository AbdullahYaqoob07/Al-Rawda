"use client";

import { PageHeading, useDocumentTitle } from "@/components/shared/states";
import { useLearnerData } from "@/components/learn/use-learner-data";
import { FeedbackCards, getPrimaryAction, PrimaryActionCard, StoryCard, TrackCard, UpcomingClassCard } from "@/components/learn/learn-cards";
import { formatYmd } from "@/lib/dates";

export default function LearnerHomePage() {
  useDocumentTitle("Classroom");
  const { state, learner, cohort, progress, today } = useLearnerData();
  const action = getPrimaryAction(state, learner.id, cohort, progress, today);

  return (
    <>
      <PageHeading eyebrow={formatYmd(today)}>Assalamu alaikum, {learner.displayName}</PageHeading>
      <PrimaryActionCard action={action} />
      <FeedbackCards state={state} learnerId={learner.id} />
      <div className="grid gap-5 md:grid-cols-2">
        <UpcomingClassCard state={state} cohort={cohort} today={today} />
        <StoryCard state={state} cohort={cohort} progress={progress} today={today} />
      </div>
      <section aria-labelledby="tracks-h" className="flex flex-col gap-3">
        <h2 id="tracks-h" className="font-display text-[24px] font-semibold">
          Your tracks
        </h2>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <TrackCard state={state} track="arabic" cohort={cohort} progress={progress} today={today} />
          <TrackCard state={state} track="quran" cohort={cohort} progress={progress} today={today} />
        </div>
      </section>
    </>
  );
}
