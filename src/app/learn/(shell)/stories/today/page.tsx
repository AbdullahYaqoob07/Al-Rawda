"use client";

import { useTranslation } from "react-i18next";
import { useLearnerData } from "@/components/learn/use-learner-data";
import { StoryReader } from "@/components/learn/story-reader";
import { EmptyState, LinkButton, PageHeading, useDocumentTitle } from "@/components/shared/states";
import { formatYmd } from "@/lib/dates";
import { releasedStories, storyToday } from "@/lib/selectors";

export default function StoryTodayPage() {
  const { t: translate } = useTranslation();
  const { state, learner, cohort, progress, today } = useLearnerData();
  const story = storyToday(state, cohort.id, today);
  useDocumentTitle(story ? "Today’s story: {{title}}" : "Today’s story", { title: story?.title });

  if (!story) {
    const recent = releasedStories(state, cohort.id, today)[0];
    return (
      <>
        <PageHeading eyebrow={translate("Story of the day · {{date}}", { date: formatYmd(today) })}>{translate("Today’s story")}</PageHeading>
        <EmptyState
          title={translate("There’s no new story today.")}
          action={
            <div className="flex flex-wrap gap-3">
              <LinkButton href="/learn/stories" size="child">
                {translate("Browse past stories")}
              </LinkButton>
              {recent ? (
                <LinkButton href={`/learn/stories/${recent.slug}`} variant="secondary" size="child">
                  {translate("Read the latest:")}{" "}{recent.title}
                </LinkButton>
              ) : null}
            </div>
          }
        >
          {translate("A new story usually comes each day. You can read any earlier story while you wait.")}
        </EmptyState>
      </>
    );
  }
  const series = story.series ? releasedStories(state, cohort.id, today).filter((s) => s.series?.id === story.series!.id) : [];
  const prev = series.find((s) => s.series!.part === story.series!.part - 1);
  return (
    <>
      <StoryReader story={story} readAt={progress.storiesRead[story.id]} learnerId={learner.id} prev={prev} eyebrow={translate("Story of the day · {{date}}", { date: formatYmd(today) })} />
      <p className="mx-auto w-full max-w-[680px]">
        <LinkButton href="/learn/stories" variant="ghost">
          {translate("Story archive →")}
        </LinkButton>
      </p>
    </>
  );
}
