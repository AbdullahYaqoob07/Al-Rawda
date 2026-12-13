"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/overlays";
import { signOutWithFeedback } from "@/components/auth/sign-out";
import { createExpiredLink, setDemoFailNext, setLessonSession } from "@/lib/actions";
import { cohortToday } from "@/lib/dates";
import { nextClass } from "@/lib/selectors";
import { DEMO } from "@/lib/fixtures";
import { resetDemo, useAppState } from "@/lib/store";
import { useSession } from "@/lib/session";

export function DemoPanel() {
  const state = useAppState();
  const session = useSession();
  const router = useRouter();
  const [confirmReset, setConfirmReset] = React.useState(false);

  return (
    <div className="flex flex-col gap-5">
      <Card>
        <CardHeader>
          <CardTitle as="h2">Sample access</CardTitle>
        </CardHeader>
        <CardContent>
          <dl className="grid gap-4 sm:grid-cols-[180px_1fr]">
            <dt className="font-semibold">Teacher</dt>
            <dd>
              Sign in → Teacher → <code className="rounded bg-muted px-1.5 py-0.5">{DEMO.teacherEmail}</code>, then “Open sign-in
              link (demo)”. Other emails get the same neutral message but the link won’t open the workspace.
            </dd>
            <dt className="font-semibold">Parent / guardian</dt>
            <dd>
              Family sign-in → <code className="rounded bg-muted px-1.5 py-0.5">{DEMO.familyEmail}</code>. Amina is confirmed, Idris
              is pending payment. Any other email starts a new, empty family.
            </dd>
            <dt className="font-semibold">Student</dt>
            <dd>
              Codes come from the family area (Create classroom code) or the demo button on the Student sign-in panel. Codes work
              once and expire after 30 minutes.
            </dd>
          </dl>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle as="h2">Try these flows</CardTitle>
        </CardHeader>
        <CardContent>
          <ol className="list-decimal space-y-2 ps-5">
            <li>Teacher confirms Idris’s pending enrollment → parent creates a code → Idris enters the classroom with both tracks.</li>
            <li>Press “Start the next class now” below → Amina’s Home and Schedule show Join class, which opens Google Meet in a new tab.</li>
            <li>Teacher edits a class in Cohorts → Timetable to change its Google Meet link for one class or every upcoming class.</li>
            <li>Amina resumes Arabic practice at question 2, uses a hint, refreshes, and finishes. The quiz is marked automatically.</li>
            <li>Amina submits her Arabic assignment → teacher gives a mark and feedback in Reviews → the mark appears in Amina’s Grades.</li>
            <li>Teacher opens Amina in the Gradebook, adds a recitation mark and publishes the week’s report → the parent sees it under Grades.</li>
            <li>Teacher schedules the draft story on an occupied date to see conflict recovery, then picks a free date.</li>
            <li>Teacher moves today’s story to another day to see the learner’s “no new story today” state.</li>
            <li>The Yunus story has a narration file that is intentionally missing, to show “Audio couldn’t load”.</li>
          </ol>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle as="h2">Controls</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <p className="text-muted-foreground">
            Current session:{" "}
            <strong className="text-foreground">
              {session === undefined ? "…" : session ? session.role : "signed out"}
            </strong>
          </p>
          <div className="flex flex-wrap gap-3">
            <Button
              variant="secondary"
              onClick={() => void signOutWithFeedback(() => toast("Signed out. Demo data kept."))}
            >
              Sign out
            </Button>
            <Button
              variant="secondary"
              aria-pressed={state?.demo.failNext ?? false}
              onClick={() => {
                setDemoFailNext(!state?.demo.failNext);
              }}
            >
              {state?.demo.failNext ? "Next save will fail (on)" : "Make the next save fail"}
            </Button>
            <Button
              variant="secondary"
              onClick={() => {
                const t = createExpiredLink("teacher", DEMO.teacherEmail);
                router.push(`/sign-in/verify?token=${t}`);
              }}
            >
              Open an expired sign-in link
            </Button>
            <Button
              variant="secondary"
              onClick={async () => {
                const s0 = state;
                const l = s0 ? nextClass(s0, s0.cohorts[0].id, cohortToday()) : undefined;
                if (!l) {
                  toast("There’s no upcoming class to start.");
                  return;
                }
                await setLessonSession(l.id, "open");
                toast.success(`Started “${l.title}”. Join class is now available to students.`);
              }}
            >
              Start the next class now
            </Button>
            <Button variant="destructive" onClick={() => setConfirmReset(true)}>
              Reset demo data
            </Button>
          </div>
          <p className="text-sm text-muted-foreground">
            Offline handling can be tried with your browser’s offline mode. Saves are refused while offline and your work is
            kept.
          </p>
          <Link href="/" className="font-medium underline underline-offset-4">
            Back to home
          </Link>
        </CardContent>
      </Card>

      <ConfirmDialog
        open={confirmReset}
        onOpenChange={setConfirmReset}
        title="Reset all demo data?"
        description="This restores the sample enrollments, lessons, stories, marks, reports and feedback, and signs you out. Changes you made in this browser will be lost."
        confirmLabel="Reset demo data"
        destructive
        onConfirm={() => {
          setConfirmReset(false);
          void signOutWithFeedback(() => {
            resetDemo();
            toast.success("Demo data restored.");
          });
        }}
      />
    </div>
  );
}
