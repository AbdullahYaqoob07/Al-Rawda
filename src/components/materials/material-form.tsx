"use client";

import { useTranslation } from "react-i18next";
import * as React from "react";
import { toast } from "sonner";
import { FilePicker } from "@/components/files/file-ui";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Checkbox, Input, NativeSelect, Textarea } from "@/components/ui/input";
import { DialogContent } from "@/components/ui/overlays";
import { saveResource } from "@/lib/actions";
import { formatYmd } from "@/lib/dates";
import { MATERIAL_FILES } from "@/lib/files";
import { cohortShortName, lessonLabel } from "@/lib/materials";
import { ApiError } from "@/lib/store";
import type { AppState, Asset, Resource, Track } from "@/lib/types";
import { cn } from "@/lib/utils";

type Errors = Partial<Record<"title" | "description" | "audience" | "files" | "form", string>>;

/** Upload once, then choose every cohort and class that should see it. */
export function MaterialForm({
  state,
  editing,
  teacherName,
  onDone,
}: {
  state: AppState;
  editing?: Resource;
  teacherName: string;
  onDone: () => void;
}) {
  const { t: translate } = useTranslation();
  const ids = React.useId();
  const [title, setTitle] = React.useState(editing?.title ?? "");
  const [description, setDescription] = React.useState(editing?.description ?? "");
  const [track, setTrack] = React.useState<Track | "">(editing?.track ?? "");
  const [kept, setKept] = React.useState<Asset[]>(editing?.files ?? []);
  const [files, setFiles] = React.useState<File[]>([]);
  const [cohortIds, setCohortIds] = React.useState<string[]>(editing?.cohortIds ?? []);
  const [lessonIds, setLessonIds] = React.useState<string[]>(editing?.lessonIds ?? []);
  const [errors, setErrors] = React.useState<Errors>({});
  const [pending, setPending] = React.useState(false);

  const roster = (cohortId: string) => state.enrollments.filter((e) => e.cohortId === cohortId && e.status === "confirmed").length;
  const classesOf = (cohortId: string) =>
    state.lessons
      .filter((l) => l.cohortId === cohortId && (!track || l.track === track))
      .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));

  const toggle = (list: string[], id: string, on: boolean) => (on ? [...new Set([...list, id])] : list.filter((x) => x !== id));

  async function submit(ev: React.FormEvent) {
    ev.preventDefault();
    const next: Errors = {};
    if (title.trim().length < 2) next.title = "Give the material a title.";
    if (!kept.length && !files.length) next.files = "Add at least one file.";
    if (!cohortIds.length && !lessonIds.length) next.audience = "Choose at least one cohort or class.";
    setErrors(next);
    if (Object.keys(next).length) return;
    setPending(true);
    try {
      const saved = await saveResource(
        { id: editing?.id, title, description, track: track || undefined, cohortIds, lessonIds, keepFiles: kept, newFiles: files },
        teacherName,
      );
      toast.success(editing ? translate("Saved “{{title}}”.", { title: saved.title }) : translate("Shared “{{title}}”.", { title: saved.title }));
      onDone();
    } catch (err) {
      if (err instanceof ApiError && err.field) setErrors({ [err.field]: err.message });
      else setErrors({ form: err instanceof ApiError ? translate(err.message) : translate("The upload didn’t finish. Your choices are still here. Try again.") });
    } finally {
      setPending(false);
    }
  }

  return (
    <DialogContent
      title={editing ? translate("Edit material") : translate("Share a material")}
      description={translate("Upload a file once and choose who sees it. Every student in the cohorts and classes you pick gets it.")}
      className="max-w-2xl"
    >
      <form onSubmit={submit} noValidate className="flex flex-col gap-5">
        <Field>
          <FieldLabel htmlFor={`${ids}-title`} required>
            {translate("Title")}
          </FieldLabel>
          <Input
            id={`${ids}-title`}
            value={title}
            maxLength={120}
            onChange={(e) => setTitle(e.target.value)}
            aria-invalid={errors.title ? true : undefined}
            aria-describedby={errors.title ? `${ids}-title-err` : undefined}
            placeholder={translate("For example: Week 3 word cards")}
          />
          <FieldError id={`${ids}-title-err`}>{errors.title}</FieldError>
        </Field>

        <div className="grid gap-5 sm:grid-cols-[minmax(0,1fr)_200px]">
          <Field>
            <FieldLabel htmlFor={`${ids}-desc`}>{translate("Note for students")}</FieldLabel>
            <Textarea
              id={`${ids}-desc`}
              value={description}
              maxLength={600}
              rows={2}
              className="min-h-[76px]"
              onChange={(e) => setDescription(e.target.value)}
              aria-invalid={errors.description ? true : undefined}
            />
            <FieldError>{errors.description}</FieldError>
          </Field>
          <Field>
            <FieldLabel htmlFor={`${ids}-track`}>{translate("Subject")}</FieldLabel>
            <NativeSelect id={`${ids}-track`} value={track} onChange={(e) => setTrack(e.target.value as Track | "")}>
              <option value="">{translate("Both subjects")}</option>
              <option value="arabic">{translate("Arabic")}</option>
              <option value="quran">{translate("Qur’an")}</option>
            </NativeSelect>
          </Field>
        </div>

        <Field>
          <FieldLabel htmlFor={`${ids}-files`} required>
            {translate("Files")}
          </FieldLabel>
          <FilePicker
            id={`${ids}-files`}
            policy={MATERIAL_FILES}
            files={files}
            onFilesChange={(f) => {
              setFiles(f);
              setErrors((e) => ({ ...e, files: undefined }));
            }}
            kept={kept}
            onKeptChange={setKept}
            error={errors.files}
            onError={(m) => setErrors((e) => ({ ...e, files: m ?? undefined }))}
            hint={translate("PDF, images, Word, PowerPoint, Excel, audio or video. Up to 10 files, 25 MB each.")}
          />
        </Field>

        <fieldset className="flex min-w-0 flex-col gap-3" aria-describedby={errors.audience ? `${ids}-aud-err` : `${ids}-aud-hint`}>
          <legend className="mb-1 text-[15px] font-semibold">
            {translate("Who sees it")}{" "}<span className="font-normal text-muted-foreground">{translate("(required)")}</span>
          </legend>
          <FieldDescription id={`${ids}-aud-hint`}>
            {translate("A whole cohort includes every class in it, now and later. Pick single classes to share with one lesson only.")}
          </FieldDescription>
          <FieldError id={`${ids}-aud-err`}>{errors.audience}</FieldError>
          {state.cohorts.map((c) => {
            const whole = cohortIds.includes(c.id);
            const classes = classesOf(c.id);
            const picked = classes.filter((l) => lessonIds.includes(l.id)).length;
            return (
              <div key={c.id} className="rounded-[16px] border border-border bg-background/50">
                <label className="flex cursor-pointer items-start gap-3 border-b border-border px-4 py-3">
                  <Checkbox
                    checked={whole}
                    onChange={(e) => {
                      setCohortIds((x) => toggle(x, c.id, e.target.checked));
                      setErrors((er) => ({ ...er, audience: undefined }));
                    }}
                  />
                  <span className="flex min-w-0 flex-col">
                    <span className="font-semibold">{translate("{{group}}, whole cohort", { group: cohortShortName(state, c.id) })}</span>
                    <span className="text-[13.5px] text-muted-foreground">
                      {c.name.split("·")[1]?.trim()} · {translate(roster(c.id) === 1 ? "1 confirmed student" : "{{number}} confirmed students", { number: roster(c.id) })}
                      {!whole && picked ? ` · ${translate(picked === 1 ? "1 class picked" : "{{number}} classes picked", { number: picked })}` : ""}
                    </span>
                  </span>
                </label>
                <details className="group" open={!whole && picked > 0 ? true : undefined}>
                  <summary className="cursor-pointer list-none px-4 py-2.5 text-[14px] font-semibold text-primary marker:hidden [&::-webkit-details-marker]:hidden">
                    <span className="group-open:hidden">{translate("Choose single classes")}</span>
                    <span className="hidden group-open:inline">{translate("Hide classes")}</span>
                  </summary>
                  <ul className="flex max-h-60 flex-col overflow-y-auto px-2 pb-2">
                    {classes.length === 0 ? <li className="px-2 py-2 text-[14px] text-muted-foreground">{translate("No classes for this subject.")}</li> : null}
                    {classes.map((l) => {
                      const cancelled = l.session === "cancelled";
                      const checked = whole || lessonIds.includes(l.id);
                      return (
                        <li key={l.id}>
                          <label className={cn("flex items-start gap-3 rounded-[10px] px-2 py-2", whole || cancelled ? "cursor-default opacity-70" : "cursor-pointer hover:bg-card")}>
                            <Checkbox
                              checked={checked}
                              disabled={whole || cancelled}
                              onChange={(e) => {
                                setLessonIds((x) => toggle(x, l.id, e.target.checked));
                                setErrors((er) => ({ ...er, audience: undefined }));
                              }}
                            />
                            <span className="flex min-w-0 flex-col text-[14.5px]">
                              <span className="font-medium">{lessonLabel(l, translate)}</span>
                              <span className="text-[13px] text-muted-foreground">
                                {formatYmd(l.date, { weekday: "short", month: "short", day: "numeric" })}
                                {whole ? translate(" · included with the whole cohort") : cancelled ? translate(" · class cancelled") : l.status !== "published" ? translate(" · visible when the lesson is published") : ""}
                              </span>
                            </span>
                          </label>
                        </li>
                      );
                    })}
                  </ul>
                </details>
              </div>
            );
          })}
        </fieldset>

        <FieldError role="alert">{errors.form}</FieldError>
        <div className="flex flex-wrap justify-end gap-3 border-t border-border pt-4">
          <Button type="button" variant="secondary" onClick={onDone} disabled={pending}>
            {translate("Cancel")}
          </Button>
          <Button type="submit" pending={pending} pendingLabel={files.length ? translate("Uploading…") : translate("Saving…")}>
            {editing ? translate("Save changes") : translate("Share material")}
          </Button>
        </div>
      </form>
    </DialogContent>
  );
}
