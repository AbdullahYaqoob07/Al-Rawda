"use client";

import { ExampleNotice, ExampleTag } from "@/components/shared/example";
import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Copy, KeyRound, LogIn, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";
import { ConfirmDialog } from "@/components/ui/overlays";
import { ProgressBar } from "@/components/ui/misc";
import { focusNextHeading } from "@/components/shared/states";
import { CODE_TTL_MIN, enterClassroomAsFamily, formatCode, issueClassroomCode } from "@/lib/actions";
import { formatDateTime } from "@/lib/dates";
import { feedbackReady, progressOf, quranReviews, vocabCounts } from "@/lib/selectors";
import { ApiError, simulateRead } from "@/lib/store";
import type { AppState, Learner } from "@/lib/types";

export async function copyText(text: string, what: string) {
  try {
    await navigator.clipboard.writeText(text);
    toast.success(`${what} copied`);
    return true;
  } catch {
    toast(`Couldn’t copy automatically. Select the ${what.toLowerCase()} and copy it.`);
    return false;
  }
}

export function ClassroomCodePanel({ state, learner }: { state: AppState; learner: Learner }) {
  const [renderedAt] = React.useState(() => Date.now());
  const current = state.codes.find((c) => c.learnerId === learner.id && !c.used && Date.parse(c.expiresAt) > renderedAt);
  const [pending, setPending] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [copied, setCopied] = React.useState(false);

  async function make() {
    setPending(true);
    setError(null);
    setCopied(false);
    try {
      await issueClassroomCode(learner.id);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "We couldn’t create a code. Try again.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="flex flex-col gap-3 rounded-[14px] border border-border bg-background/60 p-4">
      <div className="flex items-center gap-2">
        <KeyRound className="size-5 text-russet" aria-hidden="true" />
        <h3 className="font-sans text-[16px] font-semibold">Classroom code for {learner.displayName}</h3>
      </div>
      {current ? (
        <>
          <p className="font-mono text-[32px] font-bold tracking-[0.18em] text-foreground" aria-label={`Code ${current.code.split("").join(" ")}`}>
            {formatCode(current.code)}
          </p>
          <p className="text-sm text-muted-foreground">
            Expires at {formatDateTime(current.expiresAt)}. Works once, on any device. Making a new code cancels this one.
          </p>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={async () => setCopied(await copyText(formatCode(current.code), "Code"))}
            >
              <Copy aria-hidden="true" /> Copy code
            </Button>
            <Button variant="ghost" size="sm" onClick={make} pending={pending} pendingLabel="Creating…">
              <RefreshCw aria-hidden="true" /> Make a new code
            </Button>
          </div>
          <p role="status" className="text-sm font-medium text-primary">
            {copied ? "Code copied." : ""}
          </p>
        </>
      ) : (
        <>
          <p className="text-[15px] text-muted-foreground">
            Your child types this code on the Student sign-in screen. It lasts {CODE_TTL_MIN} minutes and works once.
          </p>
          <Button onClick={make} pending={pending} pendingLabel="Creating code…" className="self-start">
            Create classroom code
          </Button>
        </>
      )}
      {error ? <Alert tone="error">{error}</Alert> : null}
    </div>
  );
}

export function EnterClassroomButton({ learner, variant = "primary" }: { learner: Learner; variant?: "primary" | "secondary" }) {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [pending, setPending] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  return (
    <>
      <Button variant={variant} onClick={() => setOpen(true)}>
        <LogIn aria-hidden="true" /> Enter classroom
      </Button>
      {error ? <Alert tone="error">{error}</Alert> : null}
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title={`Open the classroom for ${learner.displayName} on this device?`}
        description="Student mode replaces your family access in this browser. To come back to payments and settings, sign in again with your email."
        confirmLabel={`Enter as ${learner.displayName}`}
        cancelLabel="Stay here"
        pending={pending}
        pendingLabel="Opening classroom…"
        onConfirm={async () => {
          setPending(true);
          try {
            await enterClassroomAsFamily(learner.id);
            focusNextHeading();
            router.replace("/learn");
          } catch (e) {
            setError(e instanceof ApiError ? e.message : "We couldn’t open the classroom. Try again.");
            setOpen(false);
          } finally {
            setPending(false);
          }
        }}
      />
    </>
  );
}

/** Optional summary: loads separately and fails locally with Retry (spec 07). */
export function WeeklySummary({ state, learner }: { state: AppState; learner: Learner }) {
  const [status, setStatus] = React.useState<"loading" | "ready" | "error">("loading");
  const [details, setDetails] = React.useState(false);
  const [loadedAt, setLoadedAt] = React.useState<string>("");
  const fetchSummary = React.useCallback(() => {
    simulateRead(400)
      .then(() => {
        setStatus("ready");
        setLoadedAt(new Date().toISOString());
      })
      .catch(() => setStatus("error"));
  }, []);
  const load = () => {
    setStatus("loading");
    fetchSummary();
  };
  React.useEffect(() => {
    fetchSummary();
  }, [fetchSummary]);

  const p = progressOf(state, learner.id);
  const v = vocabCounts(p);
  const q = quranReviews(state, learner.id);
  const arabicFeedback = state.attempts
    .filter((a) => a.learnerId === learner.id && a.status === "reviewed" && state.assignments.find((s) => s.id === a.assignmentId)?.track === "arabic")
    .sort((a, b) => (b.feedback?.reviewedAt ?? "").localeCompare(a.feedback?.reviewedAt ?? ""))[0];
  const storiesRead = Object.keys(p.storiesRead).length;
  const newFeedback = feedbackReady(state, learner.id).length;

  return (
    <section aria-labelledby="summary-h" className="flex flex-col gap-4 rounded-[16px] border border-border bg-card p-5 sm:p-6" aria-busy={status === "loading"}>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="summary-h" className="font-display text-xl font-semibold">
          Learning this week
        </h2>
        {status === "ready" ? <p className="text-sm text-muted-foreground">Updated {formatDateTime(loadedAt)}</p> : null}
      </div>
      {status === "loading" ? (
        <div className="grid gap-4 sm:grid-cols-2" role="status" aria-label="Loading weekly summary">
          <div className="h-32 rounded-[12px] bg-[#e7dccb]" />
          <div className="h-32 rounded-[12px] bg-[#e7dccb]" />
        </div>
      ) : status === "error" ? (
        <Alert tone="warning" title="The weekly summary didn’t load" action={<Button size="sm" variant="secondary" onClick={load}>Retry</Button>}>
          Enrollment and the classroom still work as normal.
        </Alert>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-3 rounded-[12px] border border-border p-4">
              <p className="text-sm font-semibold uppercase tracking-wider text-russet">Arabic</p>
              <dl className="grid grid-cols-[1fr_auto] gap-y-1 text-[15px]">
                <dt>Words practised</dt>
                <dd className="font-semibold">{v.practised}</dd>
                <dt>Recalled without help</dt>
                <dd className="font-semibold">{v.independent}</dd>
              </dl>
              <ProgressBar value={v.independent} max={Math.max(v.practised, 1)} label="Words recalled without help, out of words practised" />
            </div>
            <div className="flex flex-col gap-3 rounded-[12px] border border-border p-4">
              <p className="text-sm font-semibold uppercase tracking-wider text-russet">Qur’an</p>
              <dl className="grid grid-cols-[1fr_auto] gap-y-1 text-[15px]">
                <dt>Reading tasks reviewed</dt>
                <dd className="font-semibold">{q.count}</dd>
                <dt>Stories read (separate)</dt>
                <dd className="font-semibold">{storiesRead}</dd>
              </dl>
            </div>
          </div>
          {newFeedback ? (
            <p className="text-[15px] font-medium text-primary">
              {newFeedback} new piece{newFeedback > 1 ? "s" : ""} of teacher feedback waiting in the classroom.
            </p>
          ) : null}
          <button
            type="button"
            aria-expanded={details}
            onClick={() => setDetails((d) => !d)}
            className="self-start text-[15px] font-semibold text-primary underline underline-offset-4"
          >
            {details ? "Hide details" : "Show details"}
          </button>
          {details ? (
            <div className="fade-in flex flex-col gap-3 text-[15px]">
              <p>
                <strong>Arabic feedback:</strong>{" "}
                {arabicFeedback?.feedback ? `“${arabicFeedback.feedback.nextStep}”` : "No Arabic feedback yet this week."}
              </p>
              <p>
                <strong>Qur’an next step:</strong> {q.latestNextStep ? `“${q.latestNextStep}”` : "Your teacher will share one after the first reading check."}
              </p>
              <p className="text-muted-foreground">
                {v.hintAssisted > 0
                  ? `${v.hintAssisted} word${v.hintAssisted > 1 ? "s were" : " was"} answered with a hint and will come up again for independent recall.`
                  : "No hint-assisted words waiting for review."}
              </p>
            </div>
          ) : null}
        </>
      )}
    </section>
  );
}

export function PaymentInstructions({ reference, amount, deadline }: { reference: string; amount: string; deadline?: string }) {
  const [copied, setCopied] = React.useState(false);
  return (
    <div className="flex flex-col gap-3 rounded-[14px] border border-border bg-background/60 p-4">
      <h3 className="font-sans text-[16px] font-semibold">Payment instructions</h3>
      <dl className="grid grid-cols-[minmax(110px,auto)_1fr] gap-x-4 gap-y-2 text-[15px]">
        <dt className="text-muted-foreground">Amount</dt>
        <dd className="font-semibold">
          {amount}
          <ExampleTag />
        </dd>
        <dt className="text-muted-foreground">Method</dt>
        <dd>Bank transfer</dd>
        <dt className="text-muted-foreground">Account name</dt>
        <dd>Al Rawda Learning (example)</dd>
        <dt className="text-muted-foreground">Account no.</dt>
        <dd>00-0000-0000 (example)</dd>
        <dt className="text-muted-foreground">Reference</dt>
        <dd className="flex flex-wrap items-center gap-2">
          <span className="font-mono font-semibold">{reference}</span>
          <Button size="sm" variant="ghost" onClick={async () => setCopied(await copyText(reference, "Reference"))}>
            <Copy aria-hidden="true" /> Copy reference
          </Button>
        </dd>
        {deadline ? (
          <>
            <dt className="text-muted-foreground">Pay by</dt>
            <dd>
              {deadline}
              <ExampleTag />
            </dd>
          </>
        ) : null}
      </dl>
      <p role="status" className="text-sm font-medium text-primary">
        {copied ? "Reference copied." : ""}
      </p>
      <p className="text-sm text-muted-foreground">
        Include the reference so the instructor can match your transfer. Confirmation usually takes up to three days.{" "}
        <Link href="/how-it-works" className="underline">How payment works</Link>
      </p>
      <ExampleNotice>
        <strong>Demo only.</strong> The amount, account details and dates are examples. Don’t send money; nothing here is a
        real invoice.
      </ExampleNotice>
    </div>
  );
}
