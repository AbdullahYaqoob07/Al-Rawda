"use client";

import { useTranslation } from "react-i18next";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Eye } from "@/components/ui/icons";
import { useTeacher } from "@/components/shell/guard";
import { AccessScreen, LinkButton, useDocumentTitle } from "@/components/shared/states";
import { StoryReader } from "@/components/learn/story-reader";
import { cohortToday, formatYmd } from "@/lib/dates";
import { isStoryLive } from "@/lib/selectors";

export default function StoryPreviewPage() {
  const { t: translate } = useTranslation();
  const { id } = useParams<{ id: string }>();
  const { state } = useTeacher();
  const story = state.stories.find((s) => s.id === id);
  useDocumentTitle(story ? "Preview: {{title}}" : "Story not found", { title: story?.title });
  if (!story) {
    return (
      <AccessScreen tone="missing" title={translate("Story not found")} actions={<LinkButton href="/teach/stories">{translate("All stories")}</LinkButton>}>
        <p>{translate("The link may be out of date.")}</p>
      </AccessScreen>
    );
  }
  const live = isStoryLive(story, cohortToday());
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-[14px] border-2 border-dashed border-russet bg-syrup/60 p-4">
        <p className="inline-flex items-center gap-2 font-semibold text-russet">
          <Eye className="size-5" aria-hidden="true" />{" "}{translate("Preview · learner view ·")}
          {live ? translate("live now") : story.date && story.status !== "draft" ? translate("releases {{date}}", { date: formatYmd(story.date) }) : translate("not scheduled")}
        </p>
        <Link href={`/teach/stories/${story.id}`} className="inline-flex min-h-11 items-center font-semibold underline underline-offset-4">
          {translate("Back to editor")}
        </Link>
      </div>
      <StoryReader story={story} eyebrow={translate("Story of the day")} preview />
    </>
  );
}
