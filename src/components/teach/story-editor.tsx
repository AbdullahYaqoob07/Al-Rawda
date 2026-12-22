"use client";

import { useTranslation } from "react-i18next";
import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input, NativeSelect, Textarea } from "@/components/ui/input";
import { Field, FieldDescription, FieldError, FieldLabel, FieldSet } from "@/components/ui/field";
import { ConfirmDialog } from "@/components/ui/overlays";
import { LeaveGuard } from "@/components/shared/leave-guard";
import { saveStory } from "@/lib/actions";
import { addDays, cohortToday, formatYmd, isValidYmd } from "@/lib/dates";
import { isStoryLive, storySlotConflict } from "@/lib/selectors";
import { ApiError } from "@/lib/store";
import type { AppState, Story } from "@/lib/types";
import { PILOT } from "@/content/pilot";

const REF = /^Surah\s+[A-Z][\w’'‘\- ]+\s+\d{1,3}:\d{1,3}(–\d{1,3})?/;

const schema = z
  .object({
    title: z.string().trim().min(3, "Add a title."),
    retelling: z.string().trim().min(80, "Write the retelling (at least 80 characters)."),
    reference: z.string().trim(),
    question: z.string().trim(),
    keyWords: z.string(),
    narration: z.enum(["none", "speech"]),
    seriesName: z.string().trim(),
    seriesPart: z.string().trim(),
    cohortId: z.string().min(1),
    date: z.string().trim(),
    status: z.enum(["draft", "reviewed", "scheduled"]),
  })
  .superRefine((v, ctx) => {
    if (v.status !== "draft") {
      if (!REF.test(v.reference)) ctx.addIssue({ code: "custom", path: ["reference"], message: "Add an approved reference like “Surah Luqman 31:12–19”." });
      if (v.question.length < 10) ctx.addIssue({ code: "custom", path: ["question"], message: "Add one reflection question." });
      if (!isValidYmd(v.date)) ctx.addIssue({ code: "custom", path: ["date"], message: "Enter a valid date as YYYY-MM-DD." });
    } else if (v.date && !isValidYmd(v.date)) {
      ctx.addIssue({ code: "custom", path: ["date"], message: "Enter a valid date as YYYY-MM-DD, or leave it empty." });
    }
    if (v.seriesName && !/^\d+$/.test(v.seriesPart)) ctx.addIssue({ code: "custom", path: ["seriesPart"], message: "Add the part number." });
  });
type Values = z.infer<typeof schema>;

function toValues(s: Story): Values {
  return {
    title: s.title,
    retelling: s.paragraphs.join("\n\n"),
    reference: s.reference,
    question: s.question,
    keyWords: s.keyWords.map((k) => `${k.ar} = ${k.en}`).join("\n"),
    narration: s.narration?.kind === "speech" ? "speech" : "none",
    seriesName: s.series?.name ?? "",
    seriesPart: s.series ? String(s.series.part) : "",
    cohortId: s.cohortId,
    date: s.date ?? "",
    status: s.status,
  };
}

function fromValues(base: Story, v: Values): Story {
  const slugBase = v.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
  return {
    ...base,
    slug: base.slug || `${slugBase}-${base.id.slice(-4)}`,
    title: v.title.trim(),
    paragraphs: v.retelling.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean),
    reference: v.reference.trim(),
    question: v.question.trim(),
    keyWords: v.keyWords
      .split("\n")
      .map((l) => l.split("="))
      .filter((p) => p.length === 2 && p[0].trim() && p[1].trim())
      .map(([ar, en]) => ({ ar: ar.trim(), en: en.trim() })),
    narration: base.narration?.kind === "file" && v.narration === "none" ? base.narration : v.narration === "speech" ? { kind: "speech" } : null,
    series: v.seriesName ? { id: v.seriesName.toLowerCase().replace(/[^a-z0-9]+/g, "-"), name: v.seriesName, part: Number(v.seriesPart) } : undefined,
    cohortId: v.cohortId,
    date: v.date || undefined,
    status: v.status,
  };
}

export function StoryEditor({ state, story, isNew }: { state: AppState; story: Story; isNew?: boolean }) {
  const { t: translate } = useTranslation();
  const router = useRouter();
  const today = cohortToday();
  const [base, setBase] = React.useState(story);
  const [conflictId, setConflictId] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [success, setSuccess] = React.useState<string | null>(null);
  const [confirmLive, setConfirmLive] = React.useState<Values | null>(null);
  const [saving, setSaving] = React.useState(false);
  const form = useForm<Values>({ resolver: zodResolver(schema), defaultValues: toValues(story), mode: "onTouched" });
  const { errors, isDirty } = form.formState;
  const wasLive = isStoryLive(base, today);
  const [status, date, cohortId] = useWatch({ control: form.control, name: ["status", "date", "cohortId"] });
  const cohort = state.cohorts.find((c) => c.id === cohortId);
  const conflict = conflictId ? state.stories.find((s) => s.id === conflictId) : undefined;
  const liveConflict = status !== "draft" && isValidYmd(date) ? storySlotConflict(state, { id: base.id, cohortId, date }) : undefined;

  function nextFreeDate(from: string) {
    let d = from < today ? addDays(today, 1) : from;
    for (let i = 0; i < 60; i++) {
      if (!storySlotConflict(state, { id: base.id, cohortId, date: d })) return d;
      d = addDays(d, 1);
    }
    return d;
  }

  async function persist(v: Values) {
    setSaving(true);
    setError(null);
    setSuccess(null);
    setConflictId(null);
    try {
      const saved = await saveStory(fromValues(base, v));
      setBase(saved);
      form.reset(toValues(saved));
      const msg =
        saved.status === "scheduled" && saved.date
          ? translate("Story scheduled for {{date}} (cohort time, {{timezone}}).", { date: formatYmd(saved.date), timezone: translate(PILOT.timezoneLabel) })
          : saved.status === "reviewed"
            ? translate("Saved as reviewed. Schedule it when you’re ready.")
            : translate("Draft saved.");
      setSuccess(msg);
      toast.success(msg);
      if (isNew) router.replace(`/teach/stories/${saved.id}`);
    } catch (e) {
      if (e instanceof ApiError && e.code === "conflict" && e.field === "date") {
        setConflictId(e.message);
        form.setFocus("date");
      } else {
        setError(e instanceof ApiError ? translate(e.message) : translate("Save failed. Your draft is intact."));
      }
    } finally {
      setSaving(false);
    }
  }

  function onValid(v: Values) {
    if (v.status === "scheduled" && v.date && v.date < today && !wasLive) {
      form.setError("date", { message: "Choose today or a future date to schedule." });
      form.setFocus("date");
      return;
    }
    if (wasLive && (v.date !== base.date || v.status !== base.status)) {
      setConfirmLive(v);
      return;
    }
    void persist(v);
  }

  return (
    <form
      noValidate
      onSubmit={form.handleSubmit(onValid, () => setError(translate("Some fields need attention before saving with this status.")))}
      className="grid gap-6 xl:grid-cols-[minmax(0,680px)_minmax(0,1fr)]"
    >
      <LeaveGuard when={isDirty && !saving} />
      <div className="flex min-w-0 flex-col gap-6">
        {success ? <Alert tone="success" role="status">{success}</Alert> : null}
        {error ? <Alert tone="error">{error}</Alert> : null}
        {conflict ? (
          <Alert
            tone="error"
            title={translate("A story is already scheduled for this date. Choose a different day or edit that story.")}
            action={
              <>
                <Button
                  type="button"
                  size="sm"
                  onClick={() => {
                    form.setValue("date", nextFreeDate(form.getValues("date")), { shouldDirty: true, shouldValidate: true });
                    setConflictId(null);
                  }}
                >
                  {translate("Use next free date")}
                </Button>
                <Link href={`/teach/stories/${conflict.id}`} className="inline-flex h-9 items-center rounded-[10px] border border-input bg-card px-3 text-sm font-semibold">
                  {translate("Edit “{{title}}”", { title: conflict.title })}
                </Link>
              </>
            }
          >
            {conflict.date ? translate("{{date}} already has “{{title}}”.", { date: formatYmd(conflict.date), title: conflict.title }) : null}{" "}{translate("Your draft hasn’t changed.")}
          </Alert>
        ) : null}

        <FieldSet legend={translate("Content")}>
          <Field>
            <FieldLabel htmlFor="st-title" required>{translate("Title")}</FieldLabel>
            <Input id="st-title" aria-invalid={errors.title ? true : undefined} {...form.register("title")} />
            <FieldError>{errors.title?.message}</FieldError>
          </Field>
          <Field>
            <FieldLabel htmlFor="st-retelling" required>{translate("Retelling")}</FieldLabel>
            <Textarea id="st-retelling" rows={10} aria-invalid={errors.retelling ? true : undefined} aria-describedby="st-retelling-desc" {...form.register("retelling")} />
            <FieldDescription id="st-retelling-desc">{translate("Separate paragraphs with a blank line. Aim for 3–5 minutes of reading.")}</FieldDescription>
            <FieldError>{errors.retelling?.message}</FieldError>
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field className="sm:col-span-2">
              <FieldLabel htmlFor="st-reference" required={status !== "draft"}>{translate("Surah and verse reference")}</FieldLabel>
              <Input id="st-reference" placeholder={translate("Surah Luqman 31:12–19")} aria-invalid={errors.reference ? true : undefined} aria-describedby="st-ref-desc" {...form.register("reference")} />
              <FieldDescription id="st-ref-desc">{translate("Required before review. Format: Surah Name 00:00–00")}</FieldDescription>
              <FieldError>{errors.reference?.message}</FieldError>
            </Field>
            <Field className="sm:col-span-2">
              <FieldLabel htmlFor="st-question" required={status !== "draft"}>{translate("“Think about it” question")}</FieldLabel>
              <Input id="st-question" aria-invalid={errors.question ? true : undefined} {...form.register("question")} />
              <FieldError>{errors.question?.message}</FieldError>
            </Field>
            <Field className="sm:col-span-2">
              <FieldLabel htmlFor="st-kw">{translate("Key words (optional)")}</FieldLabel>
              <Textarea id="st-kw" rows={2} dir="auto" aria-describedby="st-kw-desc" {...form.register("keyWords")} />
              <FieldDescription id="st-kw-desc">{translate("One per line: Arabic = English, e.g. نَمْلَةٌ = ant")}</FieldDescription>
            </Field>
            <Field>
              <FieldLabel htmlFor="st-series">{translate("Series (optional)")}</FieldLabel>
              <Input id="st-series" {...form.register("seriesName")} />
            </Field>
            <Field>
              <FieldLabel htmlFor="st-part">{translate("Part")}</FieldLabel>
              <Input id="st-part" inputMode="numeric" aria-invalid={errors.seriesPart ? true : undefined} {...form.register("seriesPart")} />
              <FieldError>{errors.seriesPart?.message}</FieldError>
            </Field>
            <Field className="sm:col-span-2">
              <FieldLabel htmlFor="st-narr">{translate("Narration")}</FieldLabel>
              <NativeSelect id="st-narr" {...form.register("narration")}>
                <option value="none">{base.narration?.kind === "file" ? translate("Keep uploaded audio file") : translate("No narration")}</option>
                <option value="speech">{translate("Device read-aloud of the retelling")}</option>
              </NativeSelect>
              <FieldDescription>{translate("Narration never autoplays. The text is always shown.")}</FieldDescription>
            </Field>
          </div>
        </FieldSet>

        <FieldSet legend={translate("Schedule")}>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field>
              <FieldLabel htmlFor="st-cohort">{translate("Cohort")}</FieldLabel>
              <NativeSelect id="st-cohort" {...form.register("cohortId")}>
                {state.cohorts.map((c) => (
                  <option key={c.id} value={c.id}>{c.name.split("·")[0]}</option>
                ))}
              </NativeSelect>
            </Field>
            <Field>
              <FieldLabel htmlFor="st-date" required={status !== "draft"}>{translate("Date")}</FieldLabel>
              <Input id="st-date" type="date" aria-invalid={errors.date || liveConflict ? true : undefined} aria-describedby="st-date-desc" {...form.register("date")} />
              <FieldDescription id="st-date-desc">{translate("YYYY-MM-DD · {{timezoneLabel}}", { timezoneLabel: translate(PILOT.timezoneLabel) })}</FieldDescription>
              <FieldError>{errors.date?.message}</FieldError>
            </Field>
            <Field>
              <FieldLabel htmlFor="st-status">{translate("Status")}</FieldLabel>
              <NativeSelect id="st-status" {...form.register("status")}>
                <option value="draft">{translate("Draft")}</option>
                <option value="reviewed">{translate("Reviewed")}</option>
                <option value="scheduled">{translate("Scheduled")}</option>
              </NativeSelect>
            </Field>
          </div>
          {liveConflict && !conflict ? (
            <p className="text-sm font-medium text-warning-fg" role="status">
              {translate("Heads up: {{date}} already has “{{title}}”.", { date: formatYmd(date), title: liveConflict.title })}
            </p>
          ) : null}
          {cohort ? <p className="text-sm text-muted-foreground">{translate("Pilot days:")}{" "}{formatYmd(cohort.startDate, { month: "short", day: "numeric" })} – {formatYmd(cohort.endDate, { month: "short", day: "numeric" })}</p> : null}
        </FieldSet>
      </div>

      <aside className="flex flex-col gap-3 xl:sticky xl:top-6 xl:self-start">
        <div className="flex flex-col gap-3 rounded-[16px] border border-border bg-card p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="font-semibold">{translate("Publication")}</span>
            <Badge tone={wasLive ? "positive" : base.status === "scheduled" ? "russet" : "neutral"}>
              {wasLive ? translate("Live") : base.status === "scheduled" ? translate("Scheduled") : base.status === "reviewed" ? translate("Reviewed") : translate("Draft")}
            </Badge>
          </div>
          <p className="text-sm text-muted-foreground">{translate("Draft → reviewed → scheduled → live on its date.")}</p>
          <p role="status" className="text-sm">{saving ? translate("Saving…") : isDirty ? translate("Unsaved changes") : isNew ? translate("Not saved yet") : translate("All changes saved")}</p>
          <Button type="submit" pending={saving} pendingLabel={translate("Saving…")}>
            {status === "scheduled" ? translate("Save and schedule") : translate("Save")}
          </Button>
          {!isNew ? (
            <Link href={`/teach/stories/${base.id}/preview`} className="inline-flex h-11 items-center justify-center rounded-[12px] border border-input bg-card px-4 text-[15px] font-semibold">
              {translate("Preview learner view")}
            </Link>
          ) : null}
        </div>
      </aside>

      <ConfirmDialog
        open={!!confirmLive}
        onOpenChange={(o) => !o && setConfirmLive(null)}
        title={translate("This story is already live")}
        description={translate("Learners may have opened or saved “{{title}}”. Moving or unscheduling it hides it from them until its new date.", { title: base.title })}
        confirmLabel={translate("Change anyway")}
        cancelLabel={translate("Keep it live")}
        onConfirm={() => {
          const v = confirmLive!;
          setConfirmLive(null);
          void persist(v);
        }}
      />
    </form>
  );
}
