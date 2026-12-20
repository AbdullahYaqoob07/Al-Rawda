"use client";

import { useTranslation } from "react-i18next";
import { useFamily } from "@/components/shell/guard";
import { EnrollWizard } from "@/components/family/enroll-wizard";
import { LinkButton, useDocumentTitle } from "@/components/shared/states";
import { Alert } from "@/components/ui/alert";

export default function NewEnrollmentPage() {
  const { t: translate } = useTranslation();
  useDocumentTitle("Enroll · Step 1 of 3");
  const { state, family } = useFamily();
  const draft = state.enrollments.find((e) => e.familyId === family.id && e.status === "draft");
  return (
    <>
      {draft ? (
        <Alert
          tone="info"
          title={translate("You have a saved enrollment draft")}
          action={
            <LinkButton href={`/family/enroll/${draft.id}`} size="sm">
              {translate("Continue saved draft")}
            </LinkButton>
          }
        >
          {translate("You can continue it, or start a new one below.")}
        </Alert>
      ) : null}
      <EnrollWizard state={state} family={family} step={1} />
    </>
  );
}
