"use client";

import { useTranslation } from "react-i18next";
import * as React from "react";
import Link from "next/link";
import { useFieldArray, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "@/components/ui/icons";
import { toast } from "sonner";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input, NativeSelect, Textarea } from "@/components/ui/input";
import { Field, FieldDescription, FieldError, FieldLabel, FieldSet } from "@/components/ui/field";
import { ConfirmDialog } from "@/components/ui/overlays";
import { LeaveGuard } from "@/components/shared/leave-guard";
import { copyText } from "@/components/family/family-widgets";
import { normalizeMeetLink, saveLesson, setLessonPublished } from "@/lib/actions";
import { formatSession, isValidYmd } from "@/lib/dates";
import { ApiError, getState } from "@/lib/store";
import type { AppState, Lesson } from "@/lib/types";

const schema = z.object({
  track: z.enum(["arabic", "quran"], { message: "Choose a track." }),
  cohortId: z.string().min(1, "Choose a cohort."),
  week: z.coerce.number().int().min(1, "Week 1–4.").max(4, "Week 1–4."),
  title: z.string().trim().min(3, "Add a title of at least 3 characters.").max(90, "Keep the title under 90 characters."),
  objective: z.string().trim().min(10, "Describe the goal in a sentence (10+ characters)."),
  date: z.string().refine(isValidYmd, "Enter the date as YYYY-MM-DD."),
  time: z.string().regex(/^\d{2}:\d{2}$/, "Enter the time as HH:MM."),
  durationMin: z.coerce.number().int().min(15, "At least 15 minutes.").max(120, "At most 120 minutes."),
  meetingUrl: z.string().trim().refine((v) => normalizeMeetLink(v) !== null, "Paste a Google Meet link, for example https://meet.google.com/abc-defg-hij."),
  recap: z.string().max(1200, "Keep the recap under 1200 characters."),
  activity: z.string().max(600, "Keep the activity under 600 characters."),
  materials: z.array(
    z.object({
      id: z.string(),
      label: z.string().trim().min(2, "Name this material."),
      body: z.string().trim().min(1, "Add at least one line."),
    }),
  ),
});
type FormIn = z.input<typeof schema>;
type FormOut = z.output<typeof schema>;
type SaveState = "saved" | "unsaved" | "saving" | "failed";

function toForm(l: Lesson): FormIn {
  return {
    track: l.track,
    cohortId: l.cohortId,
    week: l.week,
    title: l.title,
    objective: l.objective,
    date: l.date,
    time: l.time,
    durationMin: l.durationMin,
    meetingUrl: l.meetingUrl,
    recap: l.recap,
    activity: l.activity,
    materials: l.materials.filter((m) => m.kind === "text").map((m) => ({ id: m.id, label: m.label, body: (m.body ?? []).join("\n") })),
  };
}

function fromForm(base: Lesson, v: FormIn): Lesson {
  const fileMaterials = base.materials.filter((m) => m.kind === "file");
  return {
    ...base,
    track: v.track as Lesson["track"],
    cohortId: v.cohortId,
    week: Number(v.week) || 1,
    title: v.title.trim(),
    objective: v.objective.trim(),
    date: v.date,
    time: v.time,
    durationMin: Number(v.durationMin) || 45,
    meetingUrl: normalizeMeetLink(v.meetingUrl) ?? v.meetingUrl.trim(),
    recap: v.recap,
    activity: v.activity,
    materials: [
      ...v.materials.map((m) => ({ id: m.id, label: m.label.trim(), kind: "text" as const, body: m.body.split("\n").map((s) => s.trim()).filter(Boolean) })),
      ...fileMaterials,
    ],
  };
}

export function LessonEditor({ state, lesson, isNew, onCreated }: { state: AppState; lesson: Lesson; isNew?: boolean; onCreated?: (id: string) => void }) {
  const { t: translate } = useTranslation();
  const [base, setBase] = React.useState(lesson);
  const [saveState, setSaveState] = React.useState<SaveState>(isNew ? "unsaved" : "saved");
  const [conflict, setConflict] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [publishOpen, setPublishOpen] = React.useState(false);
  const [publishing, setPublishing] = React.useState(false);
  const [notice, setNotice] = React.useState<string | null>(null);
  const summaryRef = React.useRef<HTMLDivElement>(null);
  const form = useForm<FormIn, unknown, FormOut>({ resolver: zodResolver(schema), defaultValues: toForm(lesson), mode: "onTouched" });
  const { errors, isDirty } = form.formState;
  const materials = useFieldArray({ control: form.control, name: "materials" });
  const live = state.lessons.find((l) => l.id === lesson.id);
  const status = live?.status ?? "draft";

  const shownState: SaveState = saveState === "saved" && isDirty ? "unsaved" : saveState;

  async function saveDraft() {
    const v = form.getValues();
    if (!v.title.trim()) {
      form.setError("title", { message: "Add a title before saving the draft." });
      form.setFocus("title");
      return null;
    }
    setSaveState("saving");
    setError(null);
    try {
      const saved = await saveLesson(fromForm(base, v), { expectedUpdatedAt: isNew ? undefined : base.updatedAt });
      setBase(saved);
      form.reset(v);
      setSaveState("saved");
      if (isNew) onCreated?.(saved.id);
      return saved;
    } catch (e) {
      setSaveState("failed");
      if (e instanceof ApiError && e.code === "conflict") setConflict(true);
      else setError(e instanceof ApiError ? translate(e.message) : translate("Save failed. Your changes are still in the form."));
      return null;
    }
  }

  async function requestPublish() {
    const ok = await form.trigger();
    if (!ok) {
      setError(translate("Fix the highlighted fields before publishing. The draft is unchanged."));
      requestAnimationFrame(() => summaryRef.current?.focus());
      return;
    }
    setError(null);
    setPublishOpen(true);
  }

  async function doPublish(publish: boolean) {
    setPublishing(true);
    try {
      if (publish) {
        const saved = await saveDraft();
        if (!saved) return;
      }
      await setLessonPublished(lesson.id, publish);
      setBase((b) => ({ ...b, ...getState().lessons.find((l) => l.id === lesson.id)! }));
      setNotice(publish ? translate("Published. Learners in this cohort can see the lesson.") : translate("Unpublished. The lesson is a draft again and hidden from learners."));
      toast.success(publish ? translate("Lesson published") : translate("Lesson unpublished"));
    } catch (e) {
      setError(e instanceof ApiError ? translate(e.message) : translate("Couldn’t update publication. The draft is intact."));
    } finally {
      setPublishing(false);
      setPublishOpen(false);
    }
  }

  const errorList = Object.entries(errors).filter(([k]) => k !== "materials");
  const v = useWatch({ control: form.control });
  const cohortName = state.cohorts.find((c) => c.id === v.cohortId)?.name;

  return (
    <form noValidate onSubmit={(e) => e.preventDefault()} className="flex flex-col gap-6">
      <LeaveGuard when={isDirty} />
      {/* On phones only the buttons stay fixed, so the toolbar doesn't cover the fields. */}
      <div className="contents sm:sticky sm:top-16 sm:z-20 sm:-mx-6 sm:flex sm:flex-wrap sm:items-center sm:justify-between sm:gap-3 sm:border-b sm:border-border sm:bg-background/95 sm:px-6 sm:py-3 sm:backdrop-blur lg:top-0 lg:-mx-8 lg:px-8">
        <div className="-mb-3 flex flex-wrap items-center gap-2 sm:mb-0">
          <Badge tone={status === "published" ? "positive" : "neutral"}>{status === "published" ? translate("Published") : translate("Draft")}</Badge>
          <span role="status" className="text-sm text-muted-foreground">
            {translate(shownState === "saving" ? "Saving…" : shownState === "saved" ? "All changes saved" : shownState === "failed" ? "Save failed" : "Unsaved changes")}
          </span>
        </div>
        <div className="max-sm:sticky max-sm:top-16 max-sm:z-20 max-sm:-mx-4 max-sm:border-b max-sm:border-border max-sm:bg-background/95 max-sm:px-4 max-sm:py-2 max-sm:backdrop-blur flex gap-2 max-sm:[&>*]:min-w-0 max-sm:[&>*]:flex-1 max-sm:[&>*]:justify-center max-sm:[&>*]:px-2 max-sm:[&>*]:text-sm">
          <Button type="button" variant="secondary" onClick={saveDraft} pending={saveState === "saving"} pendingLabel={translate("Saving…")}>
            {translate("Save draft")}
          </Button>
          {!isNew ? (
            <Link href={`/teach/lessons/${lesson.id}/preview`} className="inline-flex h-11 items-center rounded-[12px] border border-input bg-card px-4 text-[15px] font-semibold hover:bg-[#fffdf8]">
              {translate("Preview")}
            </Link>
          ) : null}
          {!isNew ? (
            status === "published" ? (
              <Button type="button" variant="secondary" onClick={() => setPublishOpen(true)}>
                {translate("Unpublish")}
              </Button>
            ) : (
              <Button type="button" onClick={requestPublish}>
                {translate("Publish")}
              </Button>
            )
          ) : null}
        </div>
      </div>

      {notice ? <Alert tone="success" role="status">{notice}</Alert> : null}
      {conflict ? (
        <Alert
          tone="warning"
          title={translate("This lesson changed somewhere else")}
          action={
            <>
              <Button size="sm" onClick={() => { const latest = getState().lessons.find((l) => l.id === lesson.id); if (latest) { setBase(latest); form.reset(toForm(latest)); } setConflict(false); setSaveState("saved"); }}>
                {translate("Reload latest")}
              </Button>
              <Button size="sm" variant="secondary" onClick={() => copyText(JSON.stringify(form.getValues(), null, 2), "Your changes", translate)}>
                {translate("Copy my changes")}
              </Button>
            </>
          }
        >
          {translate("Another tab saved a newer version. Reload it, or copy your changes first so nothing is lost.")}
        </Alert>
      ) : null}
      {error ? (
        <div ref={summaryRef} tabIndex={-1}>
          <Alert tone="error" title={error}>
            {errorList.length ? (
              <ul className="list-disc ps-5">
                {errorList.map(([k, e]) => (
                  <li key={k}>
                    <a href={`#le-${k}`} onClick={(ev) => { ev.preventDefault(); form.setFocus(k as keyof FormIn); }}>
                      {(e as { message?: string })?.message}
                    </a>
                  </li>
                ))}
              </ul>
            ) : null}
          </Alert>
        </div>
      ) : null}

      <div className="grid gap-6 xl:grid-cols-[minmax(0,680px)_minmax(0,1fr)]">
        <div className="flex min-w-0 flex-col gap-6">
          <FieldSet legend={translate("Basics")}>
            <div className="grid gap-4 sm:grid-cols-3">
              <Field>
                <FieldLabel htmlFor="le-track" required>{translate("Track")}</FieldLabel>
                <NativeSelect id="le-track" {...form.register("track")}>
                  <option value="arabic">{translate("Arabic")}</option>
                  <option value="quran">{translate("Qur’an")}</option>
                </NativeSelect>
              </Field>
              <Field className="sm:col-span-2">
                <FieldLabel htmlFor="le-cohortId" required>{translate("Cohort")}</FieldLabel>
                <NativeSelect id="le-cohortId" {...form.register("cohortId")}>
                  {state.cohorts.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </NativeSelect>
              </Field>
            </div>
            <Field>
              <FieldLabel htmlFor="le-title" required>{translate("Title")}</FieldLabel>
              <Input id="le-title" aria-invalid={errors.title ? true : undefined} aria-describedby="le-title-err" {...form.register("title")} />
              <FieldError id="le-title-err">{errors.title?.message}</FieldError>
            </Field>
            <Field>
              <FieldLabel htmlFor="le-objective" required>{translate("Objective")}</FieldLabel>
              <Textarea id="le-objective" rows={2} aria-invalid={errors.objective ? true : undefined} aria-describedby="le-objective-err" {...form.register("objective")} />
              <FieldError id="le-objective-err">{errors.objective?.message}</FieldError>
            </Field>
          </FieldSet>

          <FieldSet legend={translate("Schedule")}>
            <div className="grid gap-4 sm:grid-cols-4">
              <Field>
                <FieldLabel htmlFor="le-week" required>{translate("Week")}</FieldLabel>
                <Input id="le-week" type="number" min={1} max={4} inputMode="numeric" aria-invalid={errors.week ? true : undefined} aria-describedby="le-week-err" {...form.register("week")} />
                <FieldError id="le-week-err">{errors.week?.message}</FieldError>
              </Field>
              <Field>
                <FieldLabel htmlFor="le-date" required>{translate("Date")}</FieldLabel>
                <Input id="le-date" type="date" aria-invalid={errors.date ? true : undefined} aria-describedby="le-date-help le-date-err" {...form.register("date")} />
                <FieldDescription id="le-date-help">{translate("YYYY-MM-DD")}</FieldDescription>
                <FieldError id="le-date-err">{errors.date?.message}</FieldError>
              </Field>
              <Field>
                <FieldLabel htmlFor="le-time" required>{translate("Time (ET)")}</FieldLabel>
                <Input id="le-time" type="time" aria-invalid={errors.time ? true : undefined} aria-describedby="le-time-err" {...form.register("time")} />
                <FieldError id="le-time-err">{errors.time?.message}</FieldError>
              </Field>
              <Field>
                <FieldLabel htmlFor="le-durationMin" required>{translate("Minutes")}</FieldLabel>
                <Input id="le-durationMin" type="number" inputMode="numeric" aria-invalid={errors.durationMin ? true : undefined} aria-describedby="le-dur-err" {...form.register("durationMin")} />
                <FieldError id="le-dur-err">{errors.durationMin?.message}</FieldError>
              </Field>
            </div>
            <Field>
              <FieldLabel htmlFor="le-meetingUrl" required>{translate("Google Meet link")}</FieldLabel>
              <Input id="le-meetingUrl" type="url" inputMode="url" placeholder="https://meet.google.com/abc-defg-hij" aria-invalid={errors.meetingUrl ? true : undefined} aria-describedby="le-url-help le-url-err" {...form.register("meetingUrl")} />
              <FieldDescription id="le-url-help">{translate("Students see a Join class button, never the link. It unlocks 10 minutes before the class.")}</FieldDescription>
              <FieldError id="le-url-err">{errors.meetingUrl?.message}</FieldError>
            </Field>
          </FieldSet>

          <FieldSet legend={translate("Content")}>
            <Field>
              <FieldLabel htmlFor="le-recap">{translate("Recap (after class)")}</FieldLabel>
              <Textarea id="le-recap" rows={4} dir="auto" aria-describedby="le-recap-err" {...form.register("recap")} />
              <FieldError id="le-recap-err">{errors.recap?.message}</FieldError>
            </Field>
            <Field>
              <FieldLabel htmlFor="le-activity">{translate("Practice instructions")}</FieldLabel>
              <Textarea id="le-activity" rows={2} dir="auto" {...form.register("activity")} />
              <FieldError>{errors.activity?.message}</FieldError>
            </Field>
            <div className="flex flex-col gap-3">
              <p className="text-[15px] font-semibold">{translate("Text materials (low-data, shown inline)")}</p>
              {materials.fields.map((f, i) => (
                <div key={f.id} className="flex flex-col gap-3 rounded-[14px] border border-border bg-card p-4">
                  <Field>
                    <FieldLabel htmlFor={`m-${i}-label`}>{translate("Material {{number}} name", { number: i + 1 })}</FieldLabel>
                    <Input id={`m-${i}-label`} aria-invalid={errors.materials?.[i]?.label ? true : undefined} {...form.register(`materials.${i}.label` as const)} />
                    <FieldError>{errors.materials?.[i]?.label?.message}</FieldError>
                  </Field>
                  <Field>
                    <FieldLabel htmlFor={`m-${i}-body`}>{translate("Lines (one per line)")}</FieldLabel>
                    <Textarea id={`m-${i}-body`} dir="auto" rows={3} aria-invalid={errors.materials?.[i]?.body ? true : undefined} {...form.register(`materials.${i}.body` as const)} />
                    <FieldError>{errors.materials?.[i]?.body?.message}</FieldError>
                  </Field>
                  <div className="flex flex-wrap gap-2">
                    <Button type="button" size="sm" variant="ghost" disabled={i === 0} onClick={() => materials.move(i, i - 1)} aria-label={translate("Move material {{number}} up", { number: i + 1 })}>
                      <ArrowUp aria-hidden="true" />{" "}{translate("Up")}
                    </Button>
                    <Button type="button" size="sm" variant="ghost" disabled={i === materials.fields.length - 1} onClick={() => materials.move(i, i + 1)} aria-label={translate("Move material {{number}} down", { number: i + 1 })}>
                      <ArrowDown aria-hidden="true" />{" "}{translate("Down")}
                    </Button>
                    <Button type="button" size="sm" variant="ghost" onClick={() => materials.remove(i)} aria-label={translate("Remove material {{number}}", { number: i + 1 })}>
                      <Trash2 aria-hidden="true" />{" "}{translate("Remove")}
                    </Button>
                  </div>
                </div>
              ))}
              <Button type="button" variant="secondary" size="sm" className="self-start" onClick={() => materials.append({ id: `m-${Date.now().toString(36)}`, label: "", body: "" })}>
                <Plus aria-hidden="true" />{" "}{translate("Add text material")}
              </Button>
            </div>
          </FieldSet>
        </div>

        <aside className="flex flex-col gap-4">
          {!isNew ? (
            <div className="flex flex-col gap-2 rounded-[14px] border border-border bg-card p-4">
              <p className="font-semibold">{translate("Practice activity")}</p>
              {base.practiceId ? (
                <p className="text-[15px] text-muted-foreground">{translate("{{value}} questions", { value: state.practices.find((p) => p.id === base.practiceId)?.questions.length ?? 0 })}</p>
              ) : (
                <p className="text-[15px] text-muted-foreground">{translate("None yet")}</p>
              )}
              <Link href={`/teach/lessons/${lesson.id}/activity`} className="inline-flex min-h-11 items-center self-start font-medium text-primary underline underline-offset-4">
                {base.practiceId ? translate("Edit activity") : translate("Add an activity")}
              </Link>
            </div>
          ) : null}
          {base.assignmentId ? (
            <div className="flex flex-col gap-1 rounded-[14px] border border-border bg-card p-4">
              <p className="font-semibold">{translate("Assignment")}</p>
              <p className="text-[15px] text-muted-foreground">{state.assignments.find((a) => a.id === base.assignmentId)?.title}</p>
              <Link href="/teach/reviews" className="inline-flex min-h-11 items-center self-start font-medium text-primary underline underline-offset-4">{translate("Review submissions")}</Link>
            </div>
          ) : null}
          {isNew ? (
            <Button type="button" size="lg" onClick={saveDraft} pending={saveState === "saving"} pendingLabel={translate("Creating…")}>
              {translate("Create draft")}
            </Button>
          ) : null}
        </aside>
      </div>

      <ConfirmDialog
        open={publishOpen}
        onOpenChange={setPublishOpen}
        title={status === "published" ? translate("Unpublish this lesson?") : translate("Publish this lesson?")}
        description={`${v.title} · ${cohortName} · ${v.date && v.time && isValidYmd(v.date) ? formatSession(v.date, v.time) : ""}`}
        confirmLabel={status === "published" ? translate("Unpublish") : translate("Publish to learners")}
        destructive={status === "published"}
        pending={publishing}
        pendingLabel={status === "published" ? translate("Unpublishing…") : translate("Publishing…")}
        onConfirm={() => doPublish(status !== "published")}
      >
        <p className="text-[15px]">
          {status === "published"
            ? translate("Learners will no longer see this lesson. Links they saved will show an unavailable screen.")
            : translate("Learners in this cohort will see the lesson, its materials and practice on its date.")}
        </p>
      </ConfirmDialog>
    </form>
  );
}
