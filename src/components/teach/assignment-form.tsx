"use client";

import * as React from "react";
import Link from "next/link";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input, NativeSelect, Textarea } from "@/components/ui/input";
import { Dialog, DialogContent } from "@/components/ui/overlays";
import { saveAssignment } from "@/lib/actions";
import { ApiError } from "@/lib/api-error";
import type { Assignment } from "@/lib/types";

/** The task students send in after a lesson. Each lesson has at most one. */
export function AssignmentForm({ lessonId, assignment }: { lessonId: string; assignment?: Assignment }) {
  const { t: translate } = useTranslation();
  const [open, setOpen] = React.useState(false);
  const [pending, setPending] = React.useState(false);
  const [error, setError] = React.useState<{ message: string; field?: string } | null>(null);
  const id = React.useId();
  // Portals keep React's event bubbling, so this form must not submit the lesson form around it.
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    e.stopPropagation();
    const f = new FormData(e.currentTarget);
    setPending(true);
    setError(null);
    try {
      await saveAssignment(lessonId, {
        title: String(f.get("title")),
        instructions: String(f.get("instructions")),
        responseType: f.get("responseType") === "recording" ? "recording" : "text",
        dueDate: String(f.get("dueDate") ?? "") || undefined,
      });
      setOpen(false);
      toast.success(translate("Assignment saved"));
    } catch (err) {
      setError(err instanceof ApiError ? { message: err.message, field: err.field } : { message: "Couldn’t save. Try again." });
    } finally {
      setPending(false);
    }
  }
  const invalid = (field: string) => (error?.field === field ? true : undefined);
  return (
    <div className="flex flex-col gap-1 rounded-[14px] border border-border bg-card p-4">
      <p className="font-semibold">{translate("Assignment")}</p>
      <p className="text-[15px] text-muted-foreground">{assignment?.title ?? translate("None yet")}</p>
      <div className="flex flex-wrap gap-x-4">
        <button type="button" onClick={() => setOpen(true)} className="min-h-11 font-medium text-primary underline underline-offset-4">
          {assignment ? translate("Edit assignment") : translate("Add an assignment")}
        </button>
        {assignment ? (
          <Link href="/teach/reviews" className="inline-flex min-h-11 items-center font-medium text-primary underline underline-offset-4">
            {translate("Review submissions")}
          </Link>
        ) : null}
      </div>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent title={assignment ? translate("Edit assignment") : translate("Add an assignment")}>
        <form onSubmit={submit} noValidate className="flex flex-col gap-4">
          {error ? <Alert tone="error">{translate(error.message)}</Alert> : null}
          <Field>
            <FieldLabel htmlFor={`${id}-title`}>{translate("Title")}</FieldLabel>
            <Input id={`${id}-title`} name="title" dir="auto" defaultValue={assignment?.title} aria-invalid={invalid("title")} />
          </Field>
          <Field>
            <FieldLabel htmlFor={`${id}-instructions`}>{translate("Instructions")}</FieldLabel>
            <Textarea id={`${id}-instructions`} name="instructions" dir="auto" rows={4} defaultValue={assignment?.instructions} aria-invalid={invalid("instructions")} />
          </Field>
          <Field>
            <FieldLabel htmlFor={`${id}-type`}>{translate("Students answer with")}</FieldLabel>
            <NativeSelect id={`${id}-type`} name="responseType" defaultValue={assignment?.responseType ?? "text"} aria-invalid={invalid("responseType")}>
              <option value="text">{translate("Writing")}</option>
              <option value="recording">{translate("A recording")}</option>
            </NativeSelect>
          </Field>
          <Field>
            <FieldLabel htmlFor={`${id}-due`}>{translate("Due date (optional)")}</FieldLabel>
            <Input id={`${id}-due`} name="dueDate" type="date" defaultValue={assignment?.dueDate} aria-invalid={invalid("dueDate")} />
          </Field>
          <Button type="submit" pending={pending} pendingLabel={translate("Saving…")}>
            {translate("Save assignment")}
          </Button>
        </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
