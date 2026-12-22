"use client";

import * as React from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/overlays";
import { discardEnrollmentDraft } from "@/lib/actions";
import { ApiError } from "@/lib/store";

export function DiscardDraftButton({ enrollmentId, name, size = "sm" }: { enrollmentId: string; name: string; size?: "sm" | "md" }) {
  const { t: translate } = useTranslation();
  const [open, setOpen] = React.useState(false);
  const [pending, setPending] = React.useState(false);
  return (
    <>
      <Button type="button" variant="ghost" size={size} onClick={() => setOpen(true)}>
        {translate("Discard draft")}
      </Button>
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title={translate("Discard the draft for {{name}}?", { name })}
        description={translate("The answers saved in this draft will be deleted. Enrollments you’ve already submitted don’t change.")}
        confirmLabel={translate("Discard draft")}
        cancelLabel={translate("Keep draft")}
        destructive
        pending={pending}
        pendingLabel={translate("Discarding…")}
        onConfirm={async () => {
          setPending(true);
          try {
            await discardEnrollmentDraft(enrollmentId);
            toast.success(translate("Draft discarded."));
          } catch (e) {
            toast.error(translate(e instanceof ApiError ? e.message : "That didn’t go through. Try again."));
            setPending(false);
            setOpen(false);
          }
        }}
      />
    </>
  );
}
