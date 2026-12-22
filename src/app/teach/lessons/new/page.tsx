"use client";

import { NeedsCohort } from "@/components/teach/needs-cohort";
import { useTranslation } from "react-i18next";
import * as React from "react";
import { useRouter } from "next/navigation";
import { useTeacher } from "@/components/shell/guard";
import { PageHeading, useDocumentTitle } from "@/components/shared/states";
import { LessonEditor } from "@/components/teach/lesson-editor";
import { newId } from "@/lib/actions";
import { addDays, cohortToday } from "@/lib/dates";
import type { Lesson } from "@/lib/types";

export default function NewLessonPage() {
  return (
    <NeedsCohort title="New lesson">
      <NewLesson />
    </NeedsCohort>
  );
}

function NewLesson() {
  const { t: translate } = useTranslation();
  useDocumentTitle("New lesson");
  const { state } = useTeacher();
  const router = useRouter();
  const [draft] = React.useState<Lesson>(() => ({
    id: newId("ls"),
    track: "arabic",
    cohortId: state.cohorts[0].id,
    week: 1,
    title: "",
    objective: "",
    date: addDays(cohortToday(), 7),
    time: "16:30",
    durationMin: 45,
    // Reuse the cohort's existing Arabic Meet room; the teacher can change it.
    meetingUrl:
      [...state.lessons].reverse().find((l) => l.cohortId === state.cohorts[0].id && l.track === "arabic")?.meetingUrl ?? "",
    status: "draft",
    session: "scheduled",
    recap: "",
    materials: [],
    activity: "",
    replay: "none",
    updatedAt: "",
  }));
  return (
    <>
      <PageHeading eyebrow={translate("Lessons")}>{translate("New lesson")}</PageHeading>
      <LessonEditor state={state} lesson={draft} isNew onCreated={(id) => router.replace(`/teach/lessons/${id}`)} />
    </>
  );
}
