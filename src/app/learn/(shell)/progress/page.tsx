"use client";

import Link from "next/link";
import { PageHeading, useDocumentTitle } from "@/components/shared/states";
import { useLearnerData } from "@/components/learn/use-learner-data";
import { Badge } from "@/components/ui/badge";
import { ProgressBar } from "@/components/ui/misc";
import { formatDateTime } from "@/lib/dates";
import { publishedLessons, quranReviews, vocabCounts } from "@/lib/selectors";

export default function ProgressPage() {
  useDocumentTitle("Progress");
  const { state, learner, cohort, progress } = useLearnerData();
  const v = vocabCounts(progress);
  const q = quranReviews(state, learner.id);
  const lessons = publishedLessons(state, cohort.id);
  const done = progress.lessonsComplete.filter((id) => lessons.some((l) => l.id === id)).length;
  const storiesRead = Object.keys(progress.storiesRead).length;
  const feedback = state.attempts
    .filter((a) => a.learnerId === learner.id && a.status === "reviewed")
    .sort((a, b) => (b.feedback?.reviewedAt ?? "").localeCompare(a.feedback?.reviewedAt ?? ""));

  return (
    <>
      <PageHeading eyebrow="Just for you" description="Only you, your parent and your teacher can see this page.">
        Progress
      </PageHeading>
      <div className="grid gap-5 md:grid-cols-2">
        <section aria-labelledby="ar-h" className="flex flex-col gap-4 rounded-[16px] border border-border bg-card p-5">
          <h2 id="ar-h" className="font-display text-[22px] font-semibold">
            Arabic words
          </h2>
          <div className="flex flex-col gap-2">
            <p>
              <strong className="text-[22px]">{v.practised}</strong> words practised
            </p>
            <ProgressBar value={v.practised} max={20} label="Words practised, out of about 20 in the pilot" />
          </div>
          <div className="flex flex-col gap-2">
            <p>
              <strong className="text-[22px]">{v.independent}</strong> remembered on your own
            </p>
            <ProgressBar value={v.independent} max={20} label="Words remembered without a hint, out of about 20" />
          </div>
          <p className="text-sm text-muted-foreground">
            Words you answered with a hint count as practised, not as remembered on your own.
            {v.hintAssisted ? ` ${v.hintAssisted} will come up again so you can try without help.` : ""}
          </p>
        </section>
        <section aria-labelledby="qu-h" className="flex flex-col gap-4 rounded-[16px] border border-border bg-card p-5">
          <h2 id="qu-h" className="font-display text-[22px] font-semibold">
            Qur’an reading
          </h2>
          <p>
            <strong className="text-[22px]">{q.count}</strong> reading {q.count === 1 ? "check" : "checks"} reviewed by your teacher
          </p>
          <ProgressBar value={q.count} max={4} label="Reading checks reviewed, out of 4 in the pilot" />
          {q.latestNextStep ? (
            <p className="rounded-[12px] bg-accent p-3 text-[15px]">
              <span className="font-semibold text-primary">Next step: </span>
              {q.latestNextStep}
            </p>
          ) : null}
          <p className="text-sm text-muted-foreground">Stories are counted separately: you’ve read {storiesRead}.</p>
        </section>
      </div>
      <p>
        Lessons complete: <strong>{done}</strong> of {lessons.length}
      </p>
      <section aria-labelledby="fb-h" className="flex flex-col gap-3">
        <h2 id="fb-h" className="font-display text-[24px] font-semibold">
          Feedback from your teacher
        </h2>
        {feedback.length === 0 ? (
          <p className="text-muted-foreground">No feedback yet. When your teacher reviews your work, it stays here.</p>
        ) : (
          <ul className="flex flex-col gap-3">
            {feedback.map((a) => {
              const asg = state.assignments.find((x) => x.id === a.assignmentId);
              return (
                <li key={a.id}>
                  <Link href={`/learn/assignments/${a.assignmentId}#feedback`} className="flex flex-col gap-1 rounded-[14px] border border-border bg-card p-4 hover:border-foreground/50">
                    <span className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold">{asg?.title}</span>
                      <Badge tone="outline">Attempt {a.number}</Badge>
                      {!a.feedbackSeen ? <Badge tone="positive">New</Badge> : null}
                    </span>
                    <span className="text-[15px]">“{a.feedback?.nextStep}”</span>
                    <span className="text-sm text-muted-foreground">Reviewed {a.feedback ? formatDateTime(a.feedback.reviewedAt) : ""}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </>
  );
}
