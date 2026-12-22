"use client";

import { useTranslation } from "react-i18next";
import { useRouter } from "next/navigation";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { useSignOut } from "./sign-out";
import { useSession } from "@/lib/session";
import { useAppState } from "@/lib/store";
import { safeNext } from "@/lib/utils";

/** Shown on sign-in screens when a session already exists, so roles can be switched deliberately. */
export function SignedInNotice({ next }: { next?: string }) {
  const { t: translate } = useTranslation();
  const session = useSession();
  const state = useAppState();
  const router = useRouter();
  const signOutWithFeedback = useSignOut();
  if (!session || !state) return null;
  let who = "";
  let href = "/";
  let area = "";
  if (session.role === "teacher") {
    who = translate("{{name}} (teacher)", { name: session.name });
    href = "/teach";
    area = "teacher workspace";
  } else if (session.role === "family") {
    const f = state.families.find((x) => x.id === session.familyId);
    who = f?.adultName || f?.email || translate("a family account");
    href = "/family";
    area = "family area";
  } else {
    const l = state.learners.find((x) => x.id === session.learnerId);
    who = translate("{{name}} (student)", { name: l?.displayName ?? translate("a learner") });
    href = "/learn";
    area = "classroom";
  }
  // Carry on to the page they were heading for when this account can open it.
  const target = safeNext(next, href, href);
  return (
    <Alert
      tone="info"
      title={translate("You’re signed in as {{name}}", { name: who })}
      action={
        <>
          <Button size="sm" onClick={() => router.push(target)}>
            {target.startsWith("/family/enroll") ? translate("Continue to enrollment") : target !== href ? translate("Continue") : translate("Go to {{area}}", { area: translate(area) })}
          </Button>
          <Button size="sm" variant="secondary" onClick={() => void signOutWithFeedback()}>
            {translate("Sign out to switch")}
          </Button>
        </>
      }
    >
      {translate("Signing in with another role replaces this session in this browser. Your demo data stays as it is.")}
    </Alert>
  );
}
