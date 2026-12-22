"use client";

import { NeedsCohort } from "@/components/teach/needs-cohort";
import { useTranslation } from "react-i18next";
import * as React from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useTeacher } from "@/components/shell/guard";
import { PageHeading, useDocumentTitle } from "@/components/shared/states";
import { StoryEditor } from "@/components/teach/story-editor";
import { newId } from "@/lib/actions";
import { isValidYmd } from "@/lib/dates";
import type { Story } from "@/lib/types";

export default function NewStoryPage() {
  return (
    <NeedsCohort title="New story">
      <NewStory />
    </NeedsCohort>
  );
}

function NewStory() {
  const { t: translate } = useTranslation();
  useDocumentTitle("New story");
  const { state } = useTeacher();
  const sp = useSearchParams();
  const [draft] = React.useState<Story>(() => {
    const id = newId("st");
    const cohortId = state.cohorts.some((c) => c.id === sp.get("cohort")) ? sp.get("cohort")! : state.cohorts[0].id;
    const date = sp.get("date");
    return {
      id,
      slug: "",
      title: "",
      cohortId,
      date: date && isValidYmd(date) ? date : undefined,
      status: "draft",
      paragraphs: [],
      keyWords: [],
      question: "",
      reference: "",
      narration: null,
      updatedAt: "",
    };
  });
  return (
    <>
      <Link href="/teach/stories" className="inline-flex min-h-11 items-center self-start font-medium underline underline-offset-4">
        {translate("← All stories")}
      </Link>
      <PageHeading eyebrow={translate("Stories")}>{translate("New story")}</PageHeading>
      <StoryEditor state={state} story={draft} isNew />
    </>
  );
}
