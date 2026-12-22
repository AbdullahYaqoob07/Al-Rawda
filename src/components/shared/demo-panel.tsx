"use client";

import { useTranslation } from "react-i18next";
import * as React from "react";
import Link from "next/link";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/overlays";
import { useSignOut } from "@/components/auth/sign-out";
import { setDemoFailNext, setLessonSession } from "@/lib/actions";
import { cohortToday } from "@/lib/dates";
import { nextClass } from "@/lib/selectors";
import { DEMO } from "@/lib/fixtures";
import { resetDemo, useAppState } from "@/lib/store";
import { useSession } from "@/lib/session";

export function DemoPanel() {
  const { t: translate } = useTranslation();
  const state = useAppState();
  const session = useSession();
  const signOutWithFeedback = useSignOut();
  const [confirmReset, setConfirmReset] = React.useState(false);

  return (
    <div className="flex flex-col gap-5">
      <Card>
        <CardHeader>
          <CardTitle as="h2">{translate("Sample access")}</CardTitle>
        </CardHeader>
        <CardContent>
          <dl className="grid gap-4 sm:grid-cols-[180px_1fr]">
            <dt className="font-semibold">{translate("Parent / guardian")}</dt>
            <dd>
              {DEMO.familyEmail}
            </dd>
            <dt className="font-semibold">{translate("Teacher")}</dt>
            <dd>{translate("{{email}}. Choose “Forgot password?” to set a password.", { email: DEMO.teacherEmail })}</dd>
            <dt className="font-semibold">{translate("Student")}</dt>
            <dd>
              {translate("Create a code in the family area, or use the demo button on Student sign-in.")}
            </dd>
          </dl>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle as="h2">{translate("Try these flows")}</CardTitle>
        </CardHeader>
        <CardContent>
          <ol className="list-decimal space-y-2 ps-5">
            <li>{translate("Confirm Idris’s enrollment as the teacher, then create a code as the parent.")}</li>
            <li>{translate("Press “Start the next class now” below, then join it as the student.")}</li>
            <li>{translate("Finish an Arabic practice as the student.")}</li>
            <li>{translate("Send an assignment as the student, then mark it as the teacher.")}</li>
            <li>{translate("As the teacher, add a mark in the Gradebook and publish the week’s report.")}</li>
          </ol>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle as="h2">{translate("Controls")}</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <p className="text-muted-foreground">
            {translate("Current session:")}{" "}
            <strong className="text-foreground">
              {session === undefined ? "…" : session ? translate(session.role) : translate("signed out")}
            </strong>
          </p>
          <div className="flex flex-wrap gap-3">
            <Button
              variant="secondary"
              onClick={() => void signOutWithFeedback(() => toast(translate("Signed out. Demo data kept.")))}
            >
              {translate("Sign out")}
            </Button>
            <Button
              variant="secondary"
              aria-pressed={state?.demo.failNext ?? false}
              onClick={() => {
                setDemoFailNext(!state?.demo.failNext);
              }}
            >
              {state?.demo.failNext ? translate("Next save will fail (on)") : translate("Make the next save fail")}
            </Button>
            <Button
              variant="secondary"
              onClick={async () => {
                const s0 = state;
                const l = s0 ? nextClass(s0, s0.cohorts[0].id, cohortToday()) : undefined;
                if (!l) {
                  toast(translate("There’s no upcoming class to start."));
                  return;
                }
                await setLessonSession(l.id, "open");
                toast.success(translate("Started “{{title}}”. Join class is now available to students.", { title: l.title }));
              }}
            >
              {translate("Start the next class now")}
            </Button>
            <Button variant="destructive" onClick={() => setConfirmReset(true)}>
              {translate("Reset demo data")}
            </Button>
          </div>
          <Link href="/" className="font-medium underline underline-offset-4">
            {translate("Back to home")}
          </Link>
        </CardContent>
      </Card>

      <ConfirmDialog
        open={confirmReset}
        onOpenChange={setConfirmReset}
        title={translate("Reset all demo data?")}
        description={translate("Your changes in this browser will be lost, and you’ll be signed out.")}
        confirmLabel={translate("Reset demo data")}
        destructive
        onConfirm={() => {
          setConfirmReset(false);
          void signOutWithFeedback(() => {
            resetDemo();
            toast.success(translate("Demo data restored."));
          });
        }}
      />
    </div>
  );
}
