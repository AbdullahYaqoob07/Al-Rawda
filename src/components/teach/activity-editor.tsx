"use client";

import { useTranslation } from "react-i18next";
import * as React from "react";
import { useFieldArray, useForm, useWatch, type Control, type UseFormRegister, type FieldErrors } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "@/components/ui/icons";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input, NativeSelect } from "@/components/ui/input";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { PICTURES } from "@/components/learn/pictures";
import { newId, savePracticeQuestions } from "@/lib/actions";
import { ApiError } from "@/lib/store";
import type { Practice, PracticeQuestion } from "@/lib/types";

const optionSchema = z.object({
  id: z.string().trim().min(1, "Option ID is required.").regex(/^[a-z0-9-]+$/, "Use lowercase letters, numbers or hyphens."),
  label: z.string().trim().min(1, "Accessible name is required."),
  arabic: z.string(),
  translit: z.string(),
  picture: z.string(),
});
const questionSchema = z
  .object({
    id: z.string(),
    type: z.enum(["listen_match", "picture_word", "phrase_builder"]),
    vocabId: z.string().trim().min(1, "Vocabulary ID is required.").regex(/^[a-z0-9-]+$/, "Use lowercase letters, numbers or hyphens."),
    prompt: z.string().trim().min(3, "Add a prompt."),
    arabic: z.string().trim().min(1, "Add the Arabic word or phrase."),
    translit: z.string().trim(),
    meaning: z.string().trim().min(1, "Add the meaning."),
    picture: z.string(),
    hint: z.string().trim(),
    correct: z.string().trim(),
    options: z.array(optionSchema).min(2, "Add at least two options."),
  })
  .superRefine((q, ctx) => {
    const ids = q.options.map((o) => o.id.trim());
    ids.forEach((id, i) => {
      if (id && ids.indexOf(id) !== i) ctx.addIssue({ code: "custom", path: ["options", i, "id"], message: "Duplicate option ID." });
    });
    const correct = q.correct.split(",").map((s) => s.trim()).filter(Boolean);
    if (correct.length === 0) {
      ctx.addIssue({ code: "custom", path: ["correct"], message: q.type === "phrase_builder" ? "Add the phrase sequence (option IDs in order)." : "Choose the expected answer." });
    } else if (correct.some((c) => !ids.includes(c))) {
      ctx.addIssue({ code: "custom", path: ["correct"], message: "The expected answer must use existing option IDs." });
    } else if (q.type !== "phrase_builder" && correct.length > 1) {
      ctx.addIssue({ code: "custom", path: ["correct"], message: "Choose one expected answer." });
    }
    if (q.type === "listen_match") q.options.forEach((o, i) => !o.picture && ctx.addIssue({ code: "custom", path: ["options", i, "picture"], message: "Choose a picture." }));
    if (q.type !== "listen_match") q.options.forEach((o, i) => !o.arabic.trim() && ctx.addIssue({ code: "custom", path: ["options", i, "arabic"], message: "Add the Arabic word." }));
    if (q.type === "picture_word" && !q.picture) ctx.addIssue({ code: "custom", path: ["picture"], message: "Choose the prompt picture." });
  });
const schema = z.object({ title: z.string().trim().min(3, "Add a title."), questions: z.array(questionSchema).min(1, "Add at least one question.") });
type Values = z.infer<typeof schema>;

function toValues(p: Practice | undefined, title: string): Values {
  return {
    title: p?.title ?? title,
    questions: (p?.questions ?? []).map((q) => ({
      id: q.id,
      type: q.type,
      vocabId: q.vocabId,
      prompt: q.prompt,
      arabic: q.arabic,
      translit: q.translit,
      meaning: q.meaning,
      picture: q.picture ?? "",
      hint: q.hint,
      correct: q.correct.join(", "),
      options: q.options.map((o) => ({ id: o.id, label: o.label, arabic: o.arabic ?? "", translit: o.translit ?? "", picture: o.picture ?? "" })),
    })),
  };
}

function toQuestions(v: Values): PracticeQuestion[] {
  return v.questions.map((q) => ({
    id: q.id,
    type: q.type,
    vocabId: q.vocabId.trim(),
    prompt: q.prompt.trim(),
    arabic: q.arabic.trim(),
    translit: q.translit.trim(),
    meaning: q.meaning.trim(),
    picture: (q.picture || undefined) as PracticeQuestion["picture"],
    hint: q.hint.trim(),
    correct: q.correct.split(",").map((s) => s.trim()).filter(Boolean),
    options: q.options.map((o) => ({
      id: o.id.trim(),
      label: o.label.trim(),
      arabic: o.arabic.trim() || undefined,
      translit: o.translit.trim() || undefined,
      picture: (o.picture || undefined) as PracticeQuestion["options"][number]["picture"],
    })),
  }));
}

export function ActivityEditor({ practice, lessonId, lessonTitle }: { practice?: Practice; lessonId: string; lessonTitle: string }) {
  const { t: translate } = useTranslation();
  const [status, setStatus] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const form = useForm<Values>({ resolver: zodResolver(schema), defaultValues: toValues(practice, lessonTitle), mode: "onTouched" });
  const questions = useFieldArray({ control: form.control, name: "questions" });
  const { errors, isSubmitting } = form.formState;

  async function onSubmit(v: Values) {
    setError(null);
    setStatus(null);
    try {
      await savePracticeQuestions(practice?.id ?? newId("pr"), lessonId, v.title.trim(), toQuestions(v));
      form.reset(v);
      setStatus("Activity saved. Learners see the change next time they open it.");
    } catch (e) {
      setError(e instanceof ApiError ? translate(e.message) : translate("Save failed. Your edits are still here."));
    }
  }

  return (
    <form
      noValidate
      onSubmit={form.handleSubmit(onSubmit, () => setError(translate("Some questions need attention. Look for the messages below.")))}
      className="flex max-w-[860px] flex-col gap-6"
    >
      {status ? <Alert tone="success" role="status">{translate(status)}</Alert> : null}
      {error ? <Alert tone="error">{error}</Alert> : null}
      <Field>
        <FieldLabel htmlFor="act-title" required>{translate("Activity title")}</FieldLabel>
        <Input id="act-title" aria-invalid={errors.title ? true : undefined} {...form.register("title")} />
        <FieldError>{errors.title?.message}</FieldError>
      </Field>
      {errors.questions?.root?.message || errors.questions?.message ? <FieldError>{errors.questions?.root?.message ?? errors.questions?.message}</FieldError> : null}
      <ol className="flex flex-col gap-5">
        {questions.fields.map((f, i) => (
          <li key={f.id} className="flex flex-col gap-4 rounded-[16px] border border-border bg-card p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-lg font-semibold">{translate("Question {{number}}", { number: i + 1 })}</h2>
              <div className="flex flex-wrap gap-1">
                <Button type="button" size="sm" variant="ghost" disabled={i === 0} onClick={() => questions.move(i, i - 1)} aria-label={translate("Move question {{number}} up", { number: i + 1 })}>
                  <ArrowUp aria-hidden="true" />{" "}{translate("Up")}
                </Button>
                <Button type="button" size="sm" variant="ghost" disabled={i === questions.fields.length - 1} onClick={() => questions.move(i, i + 1)} aria-label={translate("Move question {{number}} down", { number: i + 1 })}>
                  <ArrowDown aria-hidden="true" />{" "}{translate("Down")}
                </Button>
                <Button type="button" size="sm" variant="ghost" onClick={() => questions.remove(i)} aria-label={translate("Remove question {{number}}", { number: i + 1 })}>
                  <Trash2 aria-hidden="true" />{" "}{translate("Remove")}
                </Button>
              </div>
            </div>
            <QuestionFields i={i} register={form.register} control={form.control} errors={errors} />
          </li>
        ))}
      </ol>
      <div className="flex flex-wrap gap-3">
        <Button
          type="button"
          variant="secondary"
          onClick={() =>
            questions.append({ id: newId("q"), type: "picture_word", vocabId: "", prompt: "Which word matches the picture?", arabic: "", translit: "", meaning: "", picture: "", hint: "", correct: "", options: [{ id: "a", label: "", arabic: "", translit: "", picture: "" }, { id: "b", label: "", arabic: "", translit: "", picture: "" }] })
          }
        >
          <Plus aria-hidden="true" />{" "}{translate("Add question")}
        </Button>
        <Button type="submit" pending={isSubmitting} pendingLabel={translate("Saving…")}>
          {translate("Save activity")}
        </Button>
      </div>
    </form>
  );
}

function QuestionFields({ i, register, control, errors }: { i: number; register: UseFormRegister<Values>; control: Control<Values>; errors: FieldErrors<Values> }) {
  const { t: translate } = useTranslation();
  const options = useFieldArray({ control, name: `questions.${i}.options` });
  const type = useWatch({ control, name: `questions.${i}.type` });
  const qe = errors.questions?.[i];
  const id = (n: string) => `q${i}-${n}`;
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field>
          <FieldLabel htmlFor={id("type")}>{translate("Question type")}</FieldLabel>
          <NativeSelect id={id("type")} {...register(`questions.${i}.type`)}>
            <option value="listen_match">{translate("Listen and match (pictures)")}</option>
            <option value="picture_word">{translate("Picture to word")}</option>
            <option value="phrase_builder">{translate("Phrase builder")}</option>
          </NativeSelect>
        </Field>
        <Field>
          <FieldLabel htmlFor={id("vocab")} required>{translate("Vocabulary ID")}</FieldLabel>
          <Input id={id("vocab")} aria-invalid={qe?.vocabId ? true : undefined} {...register(`questions.${i}.vocabId`)} />
          <FieldError>{qe?.vocabId?.message}</FieldError>
        </Field>
        <Field className="sm:col-span-2">
          <FieldLabel htmlFor={id("prompt")} required>{translate("Prompt")}</FieldLabel>
          <Input id={id("prompt")} aria-invalid={qe?.prompt ? true : undefined} {...register(`questions.${i}.prompt`)} />
          <FieldError>{qe?.prompt?.message}</FieldError>
        </Field>
        <Field>
          <FieldLabel htmlFor={id("arabic")} required>{translate("Arabic (with vowel marks)")}</FieldLabel>
          <Input id={id("arabic")} lang="ar" dir="rtl" className="font-arabic text-xl" aria-invalid={qe?.arabic ? true : undefined} {...register(`questions.${i}.arabic`)} />
          <FieldError>{qe?.arabic?.message}</FieldError>
        </Field>
        <Field>
          <FieldLabel htmlFor={id("translit")}>{translate("Transliteration")}</FieldLabel>
          <Input id={id("translit")} {...register(`questions.${i}.translit`)} />
        </Field>
        <Field>
          <FieldLabel htmlFor={id("meaning")} required>{translate("Meaning")}</FieldLabel>
          <Input id={id("meaning")} aria-invalid={qe?.meaning ? true : undefined} {...register(`questions.${i}.meaning`)} />
          <FieldError>{qe?.meaning?.message}</FieldError>
        </Field>
        {type === "picture_word" ? (
          <Field>
            <FieldLabel htmlFor={id("picture")} required>{translate("Prompt picture")}</FieldLabel>
            <NativeSelect id={id("picture")} aria-invalid={qe?.picture ? true : undefined} {...register(`questions.${i}.picture`)}>
              <option value="">{translate("Choose a picture")}</option>
              {Object.keys(PICTURES).map((p) => (
                <option key={p} value={p}>{p}</option>
              ))}
            </NativeSelect>
            <FieldError>{qe?.picture?.message}</FieldError>
          </Field>
        ) : null}
        <Field className="sm:col-span-2">
          <FieldLabel htmlFor={id("hint")}>{translate("Hint (optional)")}</FieldLabel>
          <Input id={id("hint")} {...register(`questions.${i}.hint`)} />
        </Field>
      </div>

      <fieldset className="flex flex-col gap-3">
        <legend className="mb-1 font-semibold">{translate("Options")}</legend>
        {options.fields.map((o, j) => {
          const oe = qe?.options?.[j];
          return (
            <div key={o.id} className="grid gap-3 rounded-[12px] border border-border bg-background/60 p-3 sm:grid-cols-[110px_1fr_1fr_auto]">
              <Field>
                <FieldLabel htmlFor={id(`o${j}-id`)}>{translate("ID")}</FieldLabel>
                <Input id={id(`o${j}-id`)} aria-invalid={oe?.id ? true : undefined} {...register(`questions.${i}.options.${j}.id`)} />
                <FieldError>{oe?.id?.message}</FieldError>
              </Field>
              <Field>
                <FieldLabel htmlFor={id(`o${j}-label`)}>{translate("Accessible name")}</FieldLabel>
                <Input id={id(`o${j}-label`)} aria-invalid={oe?.label ? true : undefined} {...register(`questions.${i}.options.${j}.label`)} />
                <FieldError>{oe?.label?.message}</FieldError>
              </Field>
              {type === "listen_match" ? (
                <Field>
                  <FieldLabel htmlFor={id(`o${j}-pic`)}>{translate("Picture")}</FieldLabel>
                  <NativeSelect id={id(`o${j}-pic`)} aria-invalid={oe?.picture ? true : undefined} {...register(`questions.${i}.options.${j}.picture`)}>
                    <option value="">{translate("Choose")}</option>
                    {Object.keys(PICTURES).map((p) => (
                      <option key={p} value={p}>{p}</option>
                    ))}
                  </NativeSelect>
                  <FieldError>{oe?.picture?.message}</FieldError>
                </Field>
              ) : (
                <Field>
                  <FieldLabel htmlFor={id(`o${j}-ar`)}>{translate("Arabic")}</FieldLabel>
                  <Input id={id(`o${j}-ar`)} lang="ar" dir="rtl" className="font-arabic text-xl" aria-invalid={oe?.arabic ? true : undefined} {...register(`questions.${i}.options.${j}.arabic`)} />
                  <FieldError>{oe?.arabic?.message}</FieldError>
                </Field>
              )}
              <div className="flex items-end gap-1">
                <Button type="button" size="icon" variant="ghost" disabled={j === 0} onClick={() => options.move(j, j - 1)} aria-label={translate("Move option {{number}} up", { number: j + 1 })}>
                  <ArrowUp aria-hidden="true" />
                </Button>
                <Button type="button" size="icon" variant="ghost" disabled={j === options.fields.length - 1} onClick={() => options.move(j, j + 1)} aria-label={translate("Move option {{number}} down", { number: j + 1 })}>
                  <ArrowDown aria-hidden="true" />
                </Button>
                <Button type="button" size="icon" variant="ghost" onClick={() => options.remove(j)} aria-label={translate("Remove option {{number}}", { number: j + 1 })}>
                  <Trash2 aria-hidden="true" />
                </Button>
              </div>
            </div>
          );
        })}
        {qe?.options?.root?.message || qe?.options?.message ? <FieldError>{qe?.options?.root?.message ?? qe?.options?.message}</FieldError> : null}
        <Button type="button" size="sm" variant="secondary" className="self-start" onClick={() => options.append({ id: "", label: "", arabic: "", translit: "", picture: "" })}>
          <Plus aria-hidden="true" />{" "}{translate("Add option")}
        </Button>
      </fieldset>
      <Field>
        <FieldLabel htmlFor={id("correct")} required>
          {type === "phrase_builder" ? translate("Correct sequence (option IDs in order, comma-separated)") : translate("Expected answer (option ID)")}
        </FieldLabel>
        <Input id={id("correct")} aria-invalid={qe?.correct ? true : undefined} aria-describedby={id("correct-desc")} {...register(`questions.${i}.correct`)} />
        <FieldDescription id={id("correct-desc")}>{type === "phrase_builder" ? translate("For example: hadha, kitab, kabir") : translate("For example: book")}</FieldDescription>
        <FieldError>{qe?.correct?.message}</FieldError>
      </Field>
    </>
  );
}
