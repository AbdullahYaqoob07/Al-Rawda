"use client";

import { useTranslation } from "react-i18next";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useTeacher } from "@/components/shell/guard";
import { AccessScreen, LinkButton, PageHeading, useDocumentTitle } from "@/components/shared/states";
import { ActivityEditor } from "@/components/teach/activity-editor";

export default function ActivityEditorPage() {
  const { t: translate } = useTranslation();
  const { id } = useParams<{ id: string }>();
  const { state } = useTeacher();
  const lesson = state.lessons.find((l) => l.id === id);
  const practice = lesson?.practiceId ? state.practices.find((p) => p.id === lesson.practiceId) : undefined;
  useDocumentTitle(lesson ? "Activity: {{title}}" : "Lesson not found", { title: lesson?.title });
  if (!lesson) {
    return (
      <AccessScreen tone="missing" title={translate("Lesson not found")} actions={<LinkButton href="/teach/lessons">{translate("All lessons")}</LinkButton>}>
        <p>{translate("The link may be out of date.")}</p>
      </AccessScreen>
    );
  }
  return (
    <>
      <Link href={`/teach/lessons/${lesson.id}`} className="inline-flex min-h-11 items-center self-start font-medium underline underline-offset-4">
        {translate("← Back to lesson editor")}
      </Link>
      <PageHeading eyebrow={translate("Activity editor")} description={translate("Questions, options and expected answers. Each option needs a unique ID and an accessible name.")}>
        {lesson.title}
      </PageHeading>
      <ActivityEditor practice={practice} lessonId={lesson.id} lessonTitle={lesson.title} />
    </>
  );
}
