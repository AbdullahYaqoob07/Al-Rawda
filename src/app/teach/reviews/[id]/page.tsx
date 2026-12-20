"use client";

import { useTranslation } from "react-i18next";
import * as React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useTeacher } from "@/components/shell/guard";
import { AccessScreen, LinkButton, useDocumentTitle } from "@/components/shared/states";
import { ReviewDetail } from "@/components/teach/review-detail";
import { backToList } from "@/components/teach/use-url-filters";

export default function ReviewDetailPage() {
  const { t: translate } = useTranslation();
  const { id } = useParams<{ id: string }>();
  const { state, teacher } = useTeacher();
  const attempt = state.attempts.find((a) => a.id === id);
  const [listHref, setListHref] = React.useState("/teach/reviews");
  React.useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- restore list filters after hydration
    setListHref(backToList("/teach/reviews", "alr:teach-reviews"));
  }, []);
  useDocumentTitle(attempt ? "Review attempt" : "Attempt not found");
  if (!attempt) {
    return (
      <AccessScreen tone="missing" title={translate("Attempt not found")} actions={<LinkButton href="/teach/reviews">{translate("Back to reviews")}</LinkButton>}>
        <p>{translate("The link may be out of date.")}</p>
      </AccessScreen>
    );
  }
  const next = state.attempts.find((a) => a.status === "submitted" && a.id !== attempt.id);
  return (
    <>
      <Link href={listHref} className="inline-flex min-h-11 items-center self-start font-medium underline underline-offset-4">
        {translate("← Back to reviews")}
      </Link>
      <div className="max-w-[760px]">
        <ReviewDetail state={state} attempt={attempt} reviewer={teacher.name} headingLevel={1} nextHref={next ? `/teach/reviews/${next.id}` : undefined} />
      </div>
    </>
  );
}
