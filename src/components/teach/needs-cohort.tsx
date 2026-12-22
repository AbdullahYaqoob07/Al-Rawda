"use client";

import * as React from "react";
import { useTranslation } from "react-i18next";
import { useTeacher } from "@/components/shell/guard";
import { PageHeading } from "@/components/shared/states";
import { CreateCohort } from "@/components/teach/create-cohort";

/** Lessons and stories belong to a cohort, so the first one has to exist before these pages can work. */
export function NeedsCohort({ title, children }: { title: string; children: React.ReactNode }) {
  const { t: translate } = useTranslation();
  const { state } = useTeacher();
  if (state.cohorts.length) return children;
  return (
    <PageHeading actions={<CreateCohort />} description={translate("Create a cohort first.")}>
      {translate(title)}
    </PageHeading>
  );
}
