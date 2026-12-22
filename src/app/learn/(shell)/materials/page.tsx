"use client";

import { useTranslation } from "react-i18next";
import * as React from "react";
import { useLearnerData } from "@/components/learn/use-learner-data";
import { AttachmentLink } from "@/components/files/file-ui";
import { SwapTransition } from "@/components/shared/motion";
import { EmptyState, PageHeading, useDocumentTitle } from "@/components/shared/states";
import { formatYmd, toCohortDate } from "@/lib/dates";
import { TRACK_LABEL } from "@/lib/grades";
import { lessonLabel, visibleResources } from "@/lib/materials";
import type { Track } from "@/lib/types";
import { cn } from "@/lib/utils";

const FILTERS: { value: "all" | Track; label: string }[] = [
  { value: "all", label: "All" },
  { value: "arabic", label: "Arabic" },
  { value: "quran", label: "Qur’an" },
];

export default function LearnerMaterialsPage() {
  const { t: translate } = useTranslation();
  useDocumentTitle("Materials");
  const { state, learner } = useLearnerData();
  const [filter, setFilter] = React.useState<"all" | Track>("all");
  const all = visibleResources(state, learner.id);
  const items = all.filter((x) => filter === "all" || !x.resource.track || x.resource.track === filter);

  return (
    <>
      <PageHeading description={translate("Worksheets, cards and recordings from your teacher. Open them on screen or print them at home.")}>{translate("Materials")}</PageHeading>
      {all.length === 0 ? (
        <EmptyState title={translate("No materials yet")}>{translate("When your teacher shares a file with your group, it appears here.")}</EmptyState>
      ) : (
        <>
          <div role="radiogroup" aria-label={translate("Subject")} className="flex flex-wrap gap-2">
            {FILTERS.map((f) => (
              <button
                key={f.value}
                type="button"
                role="radio"
                aria-checked={filter === f.value}
                onClick={() => setFilter(f.value)}
                className="min-h-11 rounded-full border-[1.5px] border-input bg-card px-5 font-semibold transition-colors duration-[var(--dur-2)] aria-checked:border-foreground aria-checked:bg-foreground aria-checked:text-[#fff9ef]"
              >
                {translate(f.label)}
              </button>
            ))}
          </div>
          <SwapTransition swapKey={filter}>
            {items.length === 0 ? (
              <p className="text-muted-foreground">{translate(filter === "quran" ? "No Qur’an materials yet." : "No Arabic materials yet.")}</p>
            ) : (
              <ul className="stagger grid gap-4 lg:grid-cols-2">
                {items.map(({ resource: r, reach }) => (
                  <li key={r.id} className="lift flex min-w-0 flex-col gap-3 rounded-[20px] border border-border bg-card p-5">
                    <div className="flex flex-col gap-1">
                      <h2 className="font-display text-[22px] font-semibold leading-tight">{r.title}</h2>
                      <p className="text-[14px] text-muted-foreground">
                        <span className={cn("font-semibold", r.track === "quran" ? "text-[#a4561f]" : r.track === "arabic" ? "text-[#2f5f93]" : "text-foreground")}>
                          {r.track ? translate(TRACK_LABEL[r.track]) : translate("Arabic and Qur’an")}
                        </span>
                        {" · "}
                        {reach.wholeCohort ? translate("for your whole group") : translate("for {{classes}}", { classes: reach.classes.map((l) => lessonLabel(l, translate)).join("; ") })}
                        {" · "}
                        {formatYmd(toCohortDate(new Date(r.updatedAt)), { month: "long", day: "numeric" })}
                      </p>
                    </div>
                    {r.description ? <p className="text-[16px]">{r.description}</p> : null}
                    <div className="flex flex-col gap-2">
                      {r.files.map((f) => (
                        <AttachmentLink key={f.id} asset={f} />
                      ))}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </SwapTransition>
        </>
      )}
    </>
  );
}
