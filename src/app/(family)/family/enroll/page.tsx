"use client";

import { useFamily } from "@/components/shell/guard";
import { EnrollWizard } from "@/components/family/enroll-wizard";
import { LinkButton, useDocumentTitle } from "@/components/shared/states";
import { Alert } from "@/components/ui/alert";

export default function NewEnrollmentPage() {
  useDocumentTitle("Enroll · Step 1 of 3");
  const { state, family } = useFamily();
  const draft = state.enrollments.find((e) => e.familyId === family.id && e.status === "draft");
  return (
    <>
      {draft ? (
        <Alert
          tone="info"
          title="You have a saved enrollment draft"
          action={
            <LinkButton href={`/family/enroll/${draft.id}`} size="sm">
              Continue saved draft
            </LinkButton>
          }
        >
          You can continue it, or start a new one below.
        </Alert>
      ) : null}
      <EnrollWizard state={state} family={family} step={1} />
    </>
  );
}
