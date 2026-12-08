"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { Eye } from "lucide-react";
import { useTeacher } from "@/components/shell/guard";
import { AccessScreen, LinkButton, useDocumentTitle } from "@/components/shared/states";
import { LessonView } from "@/components/learn/lesson-view";
import { cohortToday } from "@/lib/dates";
import { EMPTY_PROGRESS } from "@/lib/selectors";

export default function LessonPreviewPage() {
  const { id } = useParams<{ id: string }>();
  const { state } = useTeacher();
  const lesson = state.lessons.find((l) => l.id === id);
  useDocumentTitle(lesson ? `Preview: ${lesson.title}` : "Lesson not found");
  if (!lesson) {
    return (
      <AccessScreen tone="missing" title="Lesson not found" actions={<LinkButton href="/teach/lessons">All lessons</LinkButton>}>
        <p>The link may be out of date.</p>
      </AccessScreen>
    );
  }
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-[14px] border-2 border-dashed border-russet bg-syrup/60 p-4">
        <p className="inline-flex items-center gap-2 font-semibold text-russet">
          <Eye className="size-5" aria-hidden="true" /> Preview · learner view{lesson.status === "draft" ? " · draft, not visible to learners" : ""}
        </p>
        <Link href={`/teach/lessons/${lesson.id}`} className="inline-flex min-h-11 items-center font-semibold underline underline-offset-4">
          Back to editor
        </Link>
      </div>
      <LessonView state={state} lesson={lesson} progress={EMPTY_PROGRESS} today={cohortToday()} preview />
    </>
  );
}
