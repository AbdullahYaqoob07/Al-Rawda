"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useTeacher } from "@/components/shell/guard";
import { AccessScreen, LinkButton, PageHeading, useDocumentTitle } from "@/components/shared/states";
import { ProgressBar } from "@/components/ui/misc";
import { formatDateTime, formatYmd } from "@/lib/dates";
import { progressOf, quranReviews, vocabCounts } from "@/lib/selectors";

export default function LearnerProgressPage() {
  const { id, learnerId } = useParams<{ id: string; learnerId: string }>();
  const { state } = useTeacher();
  const learner = state.learners.find((l) => l.id === learnerId);
  const enrolled = state.enrollments.some((e) => e.learnerId === learnerId && e.cohortId === id && e.status === "confirmed");
  useDocumentTitle(learner ? `${learner.displayName} · progress` : "Learner not found");
  if (!learner || !enrolled) {
    return (
      <AccessScreen tone="missing" title="Learner not in this cohort" actions={<LinkButton href={`/teach/cohorts/${id}`}>Back to cohort</LinkButton>}>
        <p>Check the roster for the right learner.</p>
      </AccessScreen>
    );
  }
  const p = progressOf(state, learner.id);
  const v = vocabCounts(p);
  const q = quranReviews(state, learner.id);
  const check = state.readingChecks.find((r) => r.learnerId === learner.id);
  const attempts = state.attempts.filter((a) => a.learnerId === learner.id);

  return (
    <>
      <Link href={`/teach/cohorts/${id}`} className="inline-flex min-h-11 items-center self-start font-medium underline underline-offset-4">
        ← Back to roster
      </Link>
      <PageHeading eyebrow="Private progress" description="Visible to the teacher and the learner’s family only.">
        {learner.displayName}
      </PageHeading>
      <div className="grid gap-5 md:grid-cols-2">
        <section className="flex flex-col gap-3 rounded-[16px] border border-border bg-card p-5" aria-labelledby="ar">
          <h2 id="ar" className="font-display text-xl font-semibold">Arabic</h2>
          <p>{v.practised} words practised</p>
          <ProgressBar value={v.practised} max={20} label="Words practised" />
          <p>{v.independent} recalled independently · {v.hintAssisted} hint-assisted only</p>
          <ProgressBar value={v.independent} max={20} label="Words recalled independently" />
        </section>
        <section className="flex flex-col gap-3 rounded-[16px] border border-border bg-card p-5" aria-labelledby="qu">
          <h2 id="qu" className="font-display text-xl font-semibold">Qur’an</h2>
          <p>{q.count} reading reviews</p>
          {check ? (
            <div className="rounded-[12px] bg-background/70 p-3 text-[15px]">
              <p className="font-semibold">Initial reading check · {formatYmd(check.date, { month: "short", day: "numeric" })}</p>
              <p>Level (private): {check.level}</p>
              <p>Next step shared with learner: {check.nextStep}</p>
            </div>
          ) : (
            <p className="text-muted-foreground">No reading check recorded yet.</p>
          )}
          <p className="text-sm text-muted-foreground">{Object.keys(p.storiesRead).length} stories read (separate from reading progress)</p>
        </section>
      </div>
      <section aria-labelledby="att" className="flex flex-col gap-3">
        <h2 id="att" className="font-display text-xl font-semibold">Submissions</h2>
        {attempts.length === 0 ? (
          <p className="text-muted-foreground">No submissions yet.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {attempts.map((a) => (
              <li key={a.id}>
                <Link href={`/teach/reviews/${a.id}`} className="flex flex-col rounded-[14px] border border-border bg-card p-4 hover:border-foreground/50">
                  <span className="font-semibold">
                    {state.assignments.find((s) => s.id === a.assignmentId)?.title} · attempt {a.number}
                  </span>
                  <span className="text-sm text-muted-foreground">
                    {a.status === "reviewed" ? "Feedback sent" : "Waiting for feedback"} · {formatDateTime(a.submittedAt)}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
