"use client";

import * as React from "react";
import { useTranslation } from "react-i18next";
import { useRouter, useSearchParams } from "next/navigation";
import { DiscardDraftButton } from "@/components/family/discard-draft";
import { useFamily } from "@/components/shell/guard";
import { EnrollWizard } from "@/components/family/enroll-wizard";
import { LinkButton, useDocumentTitle } from "@/components/shared/states";
import { Alert } from "@/components/ui/alert";

export default function NewEnrollmentPage() {
  const { t: translate } = useTranslation();
  useDocumentTitle("Enroll · Step {{step}} of 3", { step: 1 });
  const { state, family } = useFamily();
  const router = useRouter();
  const learnerId = useSearchParams().get("learner") ?? undefined;
  const drafts = state.enrollments.filter((e) => e.familyId === family.id && e.status === "draft");
  const draft = drafts.find((e) => e.learnerId === learnerId) ?? drafts[0];
  const draftName = state.learners.find((l) => l.id === draft?.learnerId)?.displayName ?? "";

  // Browser Back from step 2 lands on this history entry: reopen the draft it created at step 1.
  const returnTo = typeof window === "undefined" ? undefined : (window.history.state?.alrDraft as string | undefined);
  const returning = drafts.some((e) => e.id === returnTo);
  React.useEffect(() => {
    if (returning) router.replace(`/family/enroll/${returnTo}?step=1`);
    // Only on arrival: after that, this entry's history state belongs to the form below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <>
      {draft ? (
        <Alert
          tone="info"
          title={translate("You have a saved enrollment draft for {{name}}", { name: draftName })}
          action={
            <>
              <LinkButton href={`/family/enroll/${draft.id}`} size="sm">
                {translate("Continue saved draft")}
              </LinkButton>
              <DiscardDraftButton key={draft.id} enrollmentId={draft.id} name={draftName} />
            </>
          }
        >
          {translate("You can continue it, or start a new one below.")}
        </Alert>
      ) : null}
      <EnrollWizard state={state} family={family} step={1} learnerId={learnerId} />
    </>
  );
}
