"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useTeacher } from "@/components/shell/guard";
import { AccessScreen, LinkButton, PageHeading, useDocumentTitle } from "@/components/shared/states";
import { LessonEditor } from "@/components/teach/lesson-editor";

export default function EditLessonPage() {
  const { id } = useParams<{ id: string }>();
  const { state } = useTeacher();
  const lesson = state.lessons.find((l) => l.id === id);
  useDocumentTitle(lesson ? `Edit: ${lesson.title}` : "Lesson not found");
  if (!lesson) {
    return (
      <AccessScreen tone="missing" title="Lesson not found" actions={<LinkButton href="/teach/lessons">All lessons</LinkButton>}>
        <p>The link may be out of date.</p>
      </AccessScreen>
    );
  }
  return (
    <>
      <Link href="/teach/lessons" className="inline-flex min-h-11 items-center self-start font-medium underline underline-offset-4">
        ← All lessons
      </Link>
      <PageHeading eyebrow="Edit lesson">{lesson.title}</PageHeading>
      <LessonEditor key={lesson.id} state={state} lesson={lesson} />
    </>
  );
}
