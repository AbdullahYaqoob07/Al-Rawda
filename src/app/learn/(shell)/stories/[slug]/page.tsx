"use client";

import { useTranslation } from "react-i18next";
import * as React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useLearnerData } from "@/components/learn/use-learner-data";
import { StoryReader } from "@/components/learn/story-reader";
import { AccessScreen, LinkButton, useDocumentTitle } from "@/components/shared/states";
import { isStoryLive, releasedStories } from "@/lib/selectors";

export default function StoryDetailPage() {
  const { t: translate } = useTranslation();
  const { slug } = useParams<{ slug: string }>();
  const { state, learner, cohort, progress, today } = useLearnerData();
  const story = state.stories.find((s) => s.slug === slug && s.cohortId === cohort.id);
  const live = story && isStoryLive(story, today);
  const [archiveHref, setArchiveHref] = React.useState("/learn/stories");
  React.useEffect(() => {
    const q = sessionStorage.getItem("alr:story-archive-query");
    // eslint-disable-next-line react-hooks/set-state-in-effect -- restore archive filters after hydration
    if (q) setArchiveHref(`/learn/stories?${q}`);
  }, []);
  useDocumentTitle(live ? story!.title : "Story not available");

  // Unknown, unreleased and draft stories share one screen (spec 01/12).
  if (!story || !live) {
    return (
      <AccessScreen
        tone="missing"
        title={translate("This story isn’t available")}
        actions={
          <>
            <LinkButton href={archiveHref}>{translate("Story archive")}</LinkButton>
            <LinkButton href="/learn/stories/today" variant="secondary">
              {translate("Today’s story")}
            </LinkButton>
          </>
        }
      >
        <p>{translate("It may not be released yet, or the link may be out of date. Stories you can read are in the archive.")}</p>
      </AccessScreen>
    );
  }
  const series = story.series ? releasedStories(state, cohort.id, today).filter((s) => s.series?.id === story.series!.id) : [];
  const prev = series.find((s) => s.series!.part === story.series!.part - 1);
  const next = series.find((s) => s.series!.part === story.series!.part + 1);

  return (
    <>
      <div className="mx-auto w-full max-w-[680px]">
        <Link href={archiveHref} className="inline-flex min-h-12 items-center font-medium underline underline-offset-4">
          {translate("← Back to archive")}
        </Link>
      </div>
      <StoryReader
        story={story}
        readAt={progress.storiesRead[story.id]}
        learnerId={learner.id}
        prev={prev}
        next={next}
        eyebrow={story.date === today ? translate("Story of the day") : translate("From the archive")}
      />
    </>
  );
}
