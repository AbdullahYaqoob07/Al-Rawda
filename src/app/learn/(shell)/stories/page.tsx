"use client";

import { useTranslation } from "react-i18next";
import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useLearnerData } from "@/components/learn/use-learner-data";
import { EmptyState, PageHeading, useDocumentTitle } from "@/components/shared/states";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input, NativeSelect } from "@/components/ui/input";
import { Field, FieldLabel } from "@/components/ui/field";
import { formatYmd, isValidYmd } from "@/lib/dates";
import { releasedStories, storyToday } from "@/lib/selectors";

const ARCHIVE_QUERY_KEY = "alr:story-archive-query";

export default function StoryArchivePage() {
  const { t: translate } = useTranslation();
  useDocumentTitle("Story archive");
  const { state, cohort, progress, today } = useLearnerData();
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();
  const series = sp.get("series") ?? "all";
  const read = sp.get("read") ?? "all";
  const fromRaw = sp.get("from") ?? "";
  const from = isValidYmd(fromRaw) ? fromRaw : "";

  React.useEffect(() => {
    sessionStorage.setItem(ARCHIVE_QUERY_KEY, sp.toString());
  }, [sp]);

  function setParam(key: string, value: string) {
    const next = new URLSearchParams(sp.toString());
    if (!value || value === "all") next.delete(key);
    else next.set(key, value);
    const qs = next.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }

  const all = releasedStories(state, cohort.id, today);
  const seriesOptions = Array.from(new Map(all.filter((s) => s.series).map((s) => [s.series!.id, s.series!.name])).entries());
  const list = all.filter(
    (s) =>
      (series === "all" || (series === "single" ? !s.series : s.series?.id === series)) &&
      (read === "all" || (read === "read" ? !!progress.storiesRead[s.id] : !progress.storiesRead[s.id])) &&
      (!from || (s.date ?? "") >= from),
  );
  const filtered = series !== "all" || read !== "all" || !!from;
  const todays = storyToday(state, cohort.id, today);

  return (
    <>
      <PageHeading
        eyebrow={translate("Qur’an stories")}
        description={translate("Every story you can read so far, newest first. Upcoming stories appear on their day.")}
        actions={
          <Link href="/learn/stories/today" className="inline-flex min-h-12 items-center rounded-[14px] bg-primary px-5 font-semibold text-white hover:bg-primary-hover">
            {todays ? translate("Today’s story") : translate("Today")}
          </Link>
        }
      >
        {translate("Story archive")}
      </PageHeading>

      <form role="search" aria-label={translate("Filter stories")} className="grid gap-4 rounded-[16px] border border-border bg-card p-4 sm:grid-cols-3" onSubmit={(e) => e.preventDefault()}>
        <Field>
          <FieldLabel htmlFor="f-series">{translate("Series")}</FieldLabel>
          <NativeSelect id="f-series" value={series} onChange={(e) => setParam("series", e.target.value)}>
            <option value="all">{translate("All stories")}</option>
            {seriesOptions.map(([id, name]) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
            <option value="single">{translate("Single stories")}</option>
          </NativeSelect>
        </Field>
        <Field>
          <FieldLabel htmlFor="f-read">{translate("Reading")}</FieldLabel>
          <NativeSelect id="f-read" value={read} onChange={(e) => setParam("read", e.target.value)}>
            <option value="all">{translate("Read and unread")}</option>
            <option value="unread">{translate("Not read yet")}</option>
            <option value="read">{translate("Already read")}</option>
          </NativeSelect>
        </Field>
        <Field>
          <FieldLabel htmlFor="f-from">{translate("From date")}</FieldLabel>
          <Input id="f-from" type="date" value={from} max={today} onChange={(e) => setParam("from", e.target.value)} aria-describedby="f-from-help" />
          <span id="f-from-help" className="text-sm text-muted-foreground">
            {translate("Format YYYY-MM-DD")}
          </span>
        </Field>
        {filtered ? (
          <Button type="button" variant="ghost" className="self-start sm:col-span-3" onClick={() => router.replace(pathname, { scroll: false })}>
            {translate("Reset filters")}
          </Button>
        ) : null}
      </form>

      <p role="status" className="text-[15px] text-muted-foreground">
        {list.length} {list.length === 1 ? translate("story") : translate("stories")}
      </p>

      {all.length === 0 ? (
        <EmptyState title={translate("No stories yet")}>{translate("The first story appears on the first day of the pilot.")}</EmptyState>
      ) : list.length === 0 ? (
        <EmptyState title={translate("No stories match these filters")} action={<Button variant="secondary" onClick={() => router.replace(pathname)}>{translate("Reset filters")}</Button>} />
      ) : (
        <ul className="grid gap-3 md:grid-cols-2">
          {list.map((s) => (
            <li key={s.id}>
              <Link href={`/learn/stories/${s.slug}`} className="flex min-h-24 flex-col gap-1.5 rounded-[16px] border border-border bg-card p-4 hover:border-foreground/50">
                <span className="text-sm text-muted-foreground">
                  {s.date === today ? translate("Today") : formatYmd(s.date!, { weekday: "short", month: "short", day: "numeric" })}
                </span>
                <span className="font-display text-[20px] font-semibold">{s.title}</span>
                <span className="flex flex-wrap gap-2">
                  {s.series ? <Badge tone="russet">{translate("{{name}} · Part {{part}}", { name: s.series.name, part: s.series.part })}</Badge> : null}
                  {progress.storiesRead[s.id] ? (
                    <Badge tone="positive">{translate("Read")}</Badge>
                  ) : null}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
