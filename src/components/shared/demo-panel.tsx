"use client";

import { useTranslation } from "react-i18next";
import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/overlays";
import { useSignOut } from "@/components/auth/sign-out";
import { createExpiredLink, setDemoFailNext, setLessonSession } from "@/lib/actions";
import { cohortToday } from "@/lib/dates";
import { nextClass } from "@/lib/selectors";
import { DEMO } from "@/lib/fixtures";
import { resetDemo, useAppState } from "@/lib/store";
import { useSession } from "@/lib/session";

export function DemoPanel() {
  const { t: translate } = useTranslation();
  const state = useAppState();
  const session = useSession();
  const router = useRouter();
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
            <dt className="font-semibold">{translate("Teacher")}</dt>
            <dd>
              {translate("Sign in → Teacher → {{email}}, then “Open sign-in link (demo)”. Other emails get the same neutral message but the link won’t open the workspace.", { email: DEMO.teacherEmail })}
            </dd>
            <dt className="font-semibold">{translate("Parent / guardian")}</dt>
            <dd>
              {translate("Family sign-in → {{email}}. Amina is confirmed, Idris is pending payment. Any other email starts a new, empty family.", { email: DEMO.familyEmail })}
            </dd>
            <dt className="font-semibold">{translate("Student")}</dt>
            <dd>
              {translate("Codes come from the family area (Create classroom code) or the demo button on the Student sign-in panel. Codes work once and expire after 30 minutes.")}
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
            <li>{translate("Teacher confirms Idris’s pending enrollment → parent creates a code → Idris enters the classroom with both tracks.")}</li>
            <li>{translate("Press “Start the next class now” below → Amina’s Home and Schedule show Join class, which opens Google Meet in a new tab.")}</li>
            <li>{translate("Teacher edits a class in Cohorts → Timetable to change its Google Meet link for one class or every upcoming class.")}</li>
            <li>{translate("Amina resumes Arabic practice at question 2, uses a hint, refreshes, and finishes. The quiz is marked automatically.")}</li>
            <li>{translate("Amina submits her Arabic assignment → teacher gives a mark and feedback in Reviews → the mark appears in Amina’s Grades.")}</li>
            <li>{translate("Teacher opens Amina in the Gradebook, adds a recitation mark and publishes the week’s report → the parent sees it under Grades.")}</li>
            <li>{translate("Teacher schedules the draft story on an occupied date to see conflict recovery, then picks a free date.")}</li>
            <li>{translate("Teacher moves today’s story to another day to see the learner’s “no new story today” state.")}</li>
            <li>{translate("The Yunus story has a narration file that is intentionally missing, to show “Audio couldn’t load”.")}</li>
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
              onClick={() => {
                const t = createExpiredLink("teacher", DEMO.teacherEmail);
                router.push(`/sign-in/verify?token=${t}`);
              }}
            >
              {translate("Open an expired sign-in link")}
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
                toast.success(`Started “${l.title}”. Join class is now available to students.`);
              }}
            >
              {translate("Start the next class now")}
            </Button>
            <Button variant="destructive" onClick={() => setConfirmReset(true)}>
              {translate("Reset demo data")}
            </Button>
          </div>
          <p className="text-sm text-muted-foreground">
            {translate("Offline handling can be tried with your browser’s offline mode. Saves are refused while offline and your work is kept.")}
          </p>
          <Link href="/" className="font-medium underline underline-offset-4">
            {translate("Back to home")}
          </Link>
        </CardContent>
      </Card>

      <ConfirmDialog
        open={confirmReset}
        onOpenChange={setConfirmReset}
        title={translate("Reset all demo data?")}
        description={translate("This restores the sample enrollments, lessons, stories, marks, reports and feedback, and signs you out. Changes you made in this browser will be lost.")}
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
