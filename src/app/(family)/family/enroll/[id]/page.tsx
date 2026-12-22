"use client";

import { useTranslation } from "react-i18next";
import { useParams, useSearchParams } from "next/navigation";
import { useFamily } from "@/components/shell/guard";
import { EnrollWizard } from "@/components/family/enroll-wizard";
import { EnrollmentStatusView } from "@/components/family/enrollment-status";
import { AccessScreen, LinkButton, useDocumentTitle } from "@/components/shared/states";

export default function EnrollmentPage() {
  const { t: translate } = useTranslation();
  const { id } = useParams<{ id: string }>();
  const sp = useSearchParams();
  const { state, family } = useFamily();
  const enrollment = state.enrollments.find((e) => e.id === id && e.familyId === family.id);
  const requested = Number(sp.get("step"));
  const step = (enrollment && enrollment.status === "draft"
    ? Math.min(Math.max(requested || enrollment.draftStep, 1), enrollment.draftStep)
    : 1) as 1 | 2 | 3;
  useDocumentTitle(enrollment?.status === "draft" ? "Enroll · Step {{step}} of 3" : "Enrollment status", { step });

  if (!enrollment) {
    return (
      <AccessScreen
        tone="missing"
        title={translate("We couldn’t find this enrollment")}
        actions={
          <>
            <LinkButton href="/family">{translate("Back to overview")}</LinkButton>
            <LinkButton href="/family/enroll" variant="secondary">
              {translate("Start an enrollment")}
            </LinkButton>
          </>
        }
      >
        <p>{translate("It may belong to another family account, or the link may be out of date.")}</p>
      </AccessScreen>
    );
  }
  if (enrollment.status === "draft") return <EnrollWizard state={state} family={family} enrollment={enrollment} step={step} />;
  return <EnrollmentStatusView state={state} enrollment={enrollment} />;
}
