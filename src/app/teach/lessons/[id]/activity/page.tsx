"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useTeacher } from "@/components/shell/guard";
import { AccessScreen, LinkButton, PageHeading, useDocumentTitle } from "@/components/shared/states";
import { ActivityEditor } from "@/components/teach/activity-editor";

export default function ActivityEditorPage() {
  const { id } = useParams<{ id: string }>();
  const { state } = useTeacher();
  const lesson = state.lessons.find((l) => l.id === id);
  const practice = lesson?.practiceId ? state.practices.find((p) => p.id === lesson.practiceId) : undefined;
  useDocumentTitle(lesson ? `Activity: ${lesson.title}` : "Lesson not found");
  if (!lesson) {
    return (
      <AccessScreen tone="missing" title="Lesson not found" actions={<LinkButton href="/teach/lessons">All lessons</LinkButton>}>
        <p>The link may be out of date.</p>
      </AccessScreen>
    );
  }
  return (
    <>
      <Link href={`/teach/lessons/${lesson.id}`} className="inline-flex min-h-11 items-center self-start font-medium underline underline-offset-4">
        ← Back to lesson editor
      </Link>
      <PageHeading eyebrow="Activity editor" description="Questions, options and expected answers. Each option needs a unique ID and an accessible name.">
        {lesson.title}
      </PageHeading>
      <ActivityEditor practice={practice} lessonId={lesson.id} lessonTitle={lesson.title} />
    </>
  );
}
