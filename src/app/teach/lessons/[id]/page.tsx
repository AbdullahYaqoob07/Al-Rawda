"use client";

import { useTranslation } from "react-i18next";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useTeacher } from "@/components/shell/guard";
import { AccessScreen, LinkButton, PageHeading, useDocumentTitle } from "@/components/shared/states";
import { LessonEditor } from "@/components/teach/lesson-editor";

export default function EditLessonPage() {
  const { t: translate } = useTranslation();
  const { id } = useParams<{ id: string }>();
  const { state } = useTeacher();
  const lesson = state.lessons.find((l) => l.id === id);
  useDocumentTitle(lesson ? "Edit: {{title}}" : "Lesson not found", { title: lesson?.title });
  if (!lesson) {
    return (
      <AccessScreen tone="missing" title={translate("Lesson not found")} actions={<LinkButton href="/teach/lessons">{translate("All lessons")}</LinkButton>}>
        <p>{translate("The link may be out of date.")}</p>
      </AccessScreen>
    );
  }
  return (
    <>
      <Link href="/teach/lessons" className="inline-flex min-h-11 items-center self-start font-medium underline underline-offset-4">
        {translate("← All lessons")}
      </Link>
      <PageHeading eyebrow={translate("Edit lesson")}>{lesson.title}</PageHeading>
      <LessonEditor key={lesson.id} state={state} lesson={lesson} />
    </>
  );
}
