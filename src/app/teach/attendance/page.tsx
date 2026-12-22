"use client";

import { useTranslation } from "react-i18next";
import * as React from "react";
import { useTeacher } from "@/components/shell/guard";
import { AttendanceGrid } from "@/components/attendance/attendance-grid";
import { RegisterForm } from "@/components/attendance/register-form";
import { PageHeading, useDocumentTitle } from "@/components/shared/states";
import { SwapTransition } from "@/components/shared/motion";
import { useUrlFilters } from "@/components/teach/use-url-filters";
import { NativeSelect } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/index";
import { heldClasses, registerRoster, registerTaken } from "@/lib/attendance";
import { formatYmd } from "@/lib/dates";
import { useNow } from "@/lib/use-now";

export default function AttendancePage() {
  const { t: translate } = useTranslation();
  const { state, teacher } = useTeacher();
  useDocumentTitle("Attendance");
  const now = useNow(60_000);
  const { values, set, setMany } = useUrlFilters(["cohort", "view", "class"] as const, "alr:teach-attendance");
  const cohorts = state.cohorts.filter((c) => registerRoster(state, c.id).length > 0);
  const cohort = cohorts.find((c) => c.id === values.cohort) ?? cohorts[0];
  const roster = cohort ? registerRoster(state, cohort.id) : [];
  const held = cohort ? heldClasses(state, cohort.id, now) : [];
  const latestFirst = held.slice().reverse();
  const lesson = latestFirst.find((l) => l.id === values.class) ?? latestFirst[0];
  const view = values.view === "overview" ? "overview" : "register";
  const pending = latestFirst.filter((l) => !registerTaken(state, l.id)).length;

  return (
    <>
      <PageHeading>{translate("Attendance")}</PageHeading>

      {!cohort ? (
        <p className="text-muted-foreground">{translate("Attendance starts once a cohort has confirmed students.")}</p>
      ) : (
        <Tabs value={view} onValueChange={(v) => set("view", v === "register" ? "" : v)} className="flex flex-col gap-6">
          <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
            <TabsList aria-label={translate("Attendance view")}>
              <TabsTrigger value="register">{translate("Register")}</TabsTrigger>
              <TabsTrigger value="overview">{translate("Overview")}</TabsTrigger>
            </TabsList>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
              {cohorts.length > 1 ? (
                <label className="flex flex-col gap-1.5 text-[14px] font-medium">
                  {translate("Cohort")}
                  <NativeSelect value={cohort.id} onChange={(e) => setMany({ cohort: e.target.value, class: "" })} className="h-11 min-w-[200px]">
                    {cohorts.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </NativeSelect>
                </label>
              ) : null}
              {view === "register" && latestFirst.length ? (
                <label className="flex flex-col gap-1.5 text-[14px] font-medium">
                  {translate("Class")}
                  <NativeSelect value={lesson?.id} onChange={(e) => set("class", e.target.value)} className="h-11 min-w-[260px]">
                    {latestFirst.map((l) => (
                      <option key={l.id} value={l.id}>
                        {formatYmd(l.date, { weekday: "short", month: "short", day: "numeric" })} · {l.track === "arabic" ? translate("Arabic") : translate("Qur’an")}
                        {registerTaken(state, l.id) ? "" : translate(" · not taken")}
                      </option>
                    ))}
                  </NativeSelect>
                </label>
              ) : null}
            </div>
          </div>

          <TabsContent value="register" className="mt-0">
            <SwapTransition swapKey={`register-${lesson?.id ?? "none"}`}>
              {lesson ? (
                <RegisterForm key={`${lesson.id}-${cohort.id}`} state={state} lesson={lesson} roster={roster} takenBy={teacher.name} />
              ) : (
                <p className="text-muted-foreground">{translate("The first register opens when the first class starts.")}</p>
              )}
            </SwapTransition>
          </TabsContent>
          <TabsContent value="overview" className="mt-0 flex flex-col gap-4">
            {pending > 0 ? (
              <p className="text-[15px] text-muted-foreground">
                {translate(pending === 1 ? "One class is still waiting for a register." : "{{number}} classes are still waiting for a register.", { number: pending })}
              </p>
            ) : null}
            <AttendanceGrid state={state} cohortId={cohort.id} roster={roster} lessons={held} now={now} onOpen={(id) => setMany({ class: id, view: "" })} />
          </TabsContent>
        </Tabs>
      )}
    </>
  );
}
