"use client";

import { useTranslation } from "react-i18next";
import * as React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useTeacher } from "@/components/shell/guard";
import { AccessScreen, LinkButton, PageHeading, useDocumentTitle } from "@/components/shared/states";
import { StoryEditor } from "@/components/teach/story-editor";
import { backToList } from "@/components/teach/use-url-filters";

export default function EditStoryPage() {
  const { t: translate } = useTranslation();
  const { id } = useParams<{ id: string }>();
  const { state } = useTeacher();
  const story = state.stories.find((s) => s.id === id);
  const [listHref, setListHref] = React.useState("/teach/stories");
  React.useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- restore list filters after hydration
    setListHref(backToList("/teach/stories", "alr:teach-stories"));
  }, []);
  useDocumentTitle(story ? "Edit: {{title}}" : "Story not found", { title: story?.title });
  if (!story) {
    return (
      <AccessScreen tone="missing" title={translate("Story not found")} actions={<LinkButton href="/teach/stories">{translate("All stories")}</LinkButton>}>
        <p>{translate("The link may be out of date.")}</p>
      </AccessScreen>
    );
  }
  return (
    <>
      <Link href={listHref} className="inline-flex min-h-11 items-center self-start font-medium underline underline-offset-4">
        {translate("← All stories")}
      </Link>
      <PageHeading eyebrow={translate("Edit story")}>{story.title}</PageHeading>
      <StoryEditor key={story.id} state={state} story={story} />
    </>
  );
}
