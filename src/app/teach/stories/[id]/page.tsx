"use client";

import * as React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useTeacher } from "@/components/shell/guard";
import { AccessScreen, LinkButton, PageHeading, useDocumentTitle } from "@/components/shared/states";
import { StoryEditor } from "@/components/teach/story-editor";
import { backToList } from "@/components/teach/use-url-filters";

export default function EditStoryPage() {
  const { id } = useParams<{ id: string }>();
  const { state } = useTeacher();
  const story = state.stories.find((s) => s.id === id);
  const [listHref, setListHref] = React.useState("/teach/stories");
  React.useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- restore list filters after hydration
    setListHref(backToList("/teach/stories", "alr:teach-stories"));
  }, []);
  useDocumentTitle(story ? `Edit: ${story.title}` : "Story not found");
  if (!story) {
    return (
      <AccessScreen tone="missing" title="Story not found" actions={<LinkButton href="/teach/stories">All stories</LinkButton>}>
        <p>The link may be out of date.</p>
      </AccessScreen>
    );
  }
  return (
    <>
      <Link href={listHref} className="inline-flex min-h-11 items-center self-start font-medium underline underline-offset-4">
        ← All stories
      </Link>
      <PageHeading eyebrow="Edit story">{story.title}</PageHeading>
      <StoryEditor key={story.id} state={state} story={story} />
    </>
  );
}
