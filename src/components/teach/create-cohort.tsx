"use client";

import { useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { Plus } from "@/components/ui/icons";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/overlays";
import { Input } from "@/components/ui/input";
import { PILOT } from "@/content/pilot";
import { cohortSchema } from "@/lib/cohorts";
import { createCohort } from "@/lib/remote-cohorts";

export function CreateCohort() {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const result = cohortSchema.safeParse({
      ...Object.fromEntries(fields),
      capacity: Number(fields.get("capacity")),
      feeCents: Math.round(Number(fields.get("fee")) * 100),
    });
    if (!result.success) {
      setError(t("Check the name and schedule. The end date must be on or after the start date."));
      return;
    }
    setPending(true);
    setError("");
    try {
      await createCohort(result.data);
      setOpen(false);
    } catch {
      setError(t("Couldn’t create the cohort. Try again."));
    } finally {
      setPending(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => {
      if (!pending) {
        setError("");
        setOpen(next);
      }
    }}>
      <DialogTrigger asChild><Button><Plus aria-hidden />{t("New cohort")}</Button></DialogTrigger>
      <DialogContent title={t("New cohort")} description={t("Families can choose this group as soon as you create it.")}>
        <form className="grid gap-4" onSubmit={submit}>
          <fieldset disabled={pending} className="grid grid-cols-2 gap-3 text-sm font-medium [&_label]:grid [&_label]:min-w-0 [&_label]:gap-1">
            <label className="col-span-2">{t("Cohort name")}<Input name="name" required maxLength={100} /></label>
            <label className="col-span-2">{t("Schedule (ET)")}<Input name="schedule" required maxLength={200} placeholder={t("Saturdays, 10:00–11:30 AM ET")} /></label>
            <label className="max-sm:col-span-2">{t("Start date")}<Input name="startDate" type="date" required /></label>
            <label className="max-sm:col-span-2">{t("End date")}<Input name="endDate" type="date" required /></label>
            <label>{t("Capacity")}<Input name="capacity" type="number" min={1} required defaultValue={8} /></label>
            <label>{t("Fee (USD)")}<Input name="fee" type="number" min={0} step="0.01" required defaultValue={PILOT.feeCents / 100} /></label>
          </fieldset>
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" disabled={pending} onClick={() => setOpen(false)}>{t("Cancel")}</Button>
            <Button type="submit" pending={pending}>{t("Create cohort")}</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
