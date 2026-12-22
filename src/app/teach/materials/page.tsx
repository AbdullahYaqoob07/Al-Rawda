"use client";

import { useTranslation } from "react-i18next";
import * as React from "react";
import { toast } from "sonner";
import { Pencil, Trash2, Upload } from "@/components/ui/icons";
import { useTeacher } from "@/components/shell/guard";
import { AttachmentLink } from "@/components/files/file-ui";
import { MaterialForm } from "@/components/materials/material-form";
import { EmptyState, PageHeading, useDocumentTitle } from "@/components/shared/states";
import { Button } from "@/components/ui/button";
import { ConfirmDialog, Dialog } from "@/components/ui/overlays";
import { deleteResource } from "@/lib/actions";
import { formatDateTime } from "@/lib/dates";
import { TRACK_LABEL } from "@/lib/grades";
import { audienceLines, studentReach } from "@/lib/materials";
import { ApiError } from "@/lib/store";
import type { Resource } from "@/lib/types";

export default function TeacherMaterialsPage() {
  const { t: translate } = useTranslation();
  useDocumentTitle("Materials");
  const { state, teacher } = useTeacher();
  const [formOpen, setFormOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<Resource | undefined>();
  const [removing, setRemoving] = React.useState<Resource | undefined>();
  const [pending, setPending] = React.useState(false);
  const items = [...state.resources].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

  function openForm(r?: Resource) {
    setEditing(r);
    setFormOpen(true);
  }

  return (
    <>
      <PageHeading
        description={translate("Upload a worksheet, slides or a recording once and choose the cohorts and classes that see it. Save again after roster changes.")}
        actions={
          <Button onClick={() => openForm()}>
            <Upload aria-hidden="true" />{" "}{translate("Share a material")}
          </Button>
        }
      >
        {translate("Materials")}
      </PageHeading>

      {items.length === 0 ? (
        <EmptyState title={translate("Nothing shared yet")} action={<Button onClick={() => openForm()}>{translate("Share a material")}</Button>}>
          {translate("Files you share appear in each student’s Materials page and in the lessons you choose.")}
        </EmptyState>
      ) : (
        <ul className="stagger grid gap-4 xl:grid-cols-2">
          {items.map((r) => {
            const reach = studentReach(state, r);
            return (
              <li key={r.id} className="lift flex min-w-0 flex-col gap-4 rounded-[20px] border border-border bg-card p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex min-w-0 flex-col gap-1">
                    <h2 className="font-display text-[21px] font-semibold leading-tight">{r.title}</h2>
                    <p className="text-[13.5px] text-muted-foreground">
                      {r.track ? translate(TRACK_LABEL[r.track]) : translate("Both subjects")} · {translate("updated {{when}}", { when: formatDateTime(r.updatedAt) })}
                    </p>
                  </div>
                  <div className="flex gap-1">
                    <Button variant="ghost" size="sm" onClick={() => openForm(r)}>
                      <Pencil aria-hidden="true" />{" "}{translate("Edit")}<span className="sr-only"> {r.title}</span>
                    </Button>
                    <Button variant="ghost" size="sm" onClick={() => setRemoving(r)}>
                      <Trash2 aria-hidden="true" />{" "}{translate("Remove")}<span className="sr-only"> {r.title}</span>
                    </Button>
                  </div>
                </div>
                {r.description ? <p className="text-[15px]">{r.description}</p> : null}
                <div className="flex flex-col gap-2">
                  {r.files.map((f) => (
                    <AttachmentLink key={f.id} asset={f} />
                  ))}
                </div>
                <div className="mt-auto border-t border-border pt-3 text-[14px]">
                  <p className="font-semibold">
                    {translate("Shared with")}{" "}
                    <span className="font-normal text-muted-foreground">
                      · {translate(reach === 1 ? "visible to 1 student now" : "visible to {{number}} students now", { number: reach })}
                    </span>
                  </p>
                  <ul className="mt-1 flex flex-col gap-0.5 text-muted-foreground">
                    {audienceLines(state, r, translate).map((line) => (
                      <li key={line}>{line}</li>
                    ))}
                  </ul>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        {formOpen ? <MaterialForm key={editing?.id ?? "new"} state={state} editing={editing} teacherName={teacher.name} onDone={() => setFormOpen(false)} /> : null}
      </Dialog>

      <ConfirmDialog
        open={!!removing}
        onOpenChange={(o) => !o && setRemoving(undefined)}
        title={translate("Remove “{{title}}”?", { title: removing?.title ?? "" })}
        description={translate("It disappears from every cohort and class it was shared with. Students can no longer open the files.")}
        confirmLabel={translate("Remove material")}
        destructive
        pending={pending}
        pendingLabel={translate("Removing…")}
        onConfirm={async () => {
          if (!removing) return;
          setPending(true);
          try {
            await deleteResource(removing.id);
            toast.success(translate("Removed “{{title}}”.", { title: removing.title }));
            setRemoving(undefined);
          } catch (err) {
            toast.error(err instanceof ApiError ? translate(err.message) : translate("That didn’t go through. Try again."));
          } finally {
            setPending(false);
          }
        }}
      />
    </>
  );
}
