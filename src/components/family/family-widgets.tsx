"use client";

import { useTranslation } from "react-i18next";
import * as React from "react";
import Link from "next/link";
import { useAuthProgress } from "@/components/auth/auth-progress";
import { toast } from "sonner";
import { Copy, KeyRound, LogIn, RefreshCw } from "@/components/ui/icons";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";
import { ConfirmDialog } from "@/components/ui/overlays";
import { ProgressBar } from "@/components/ui/misc";
import { focusNextHeading } from "@/components/shared/states";
import { CODE_TTL_MIN, enterClassroomAsFamily, formatCode, issueClassroomCode } from "@/lib/actions";
import { PILOT } from "@/content/pilot";
import { formatDateTime } from "@/lib/dates";
import { feedbackReady, progressOf, quranReviews, vocabCounts } from "@/lib/selectors";
import { ApiError, simulateRead } from "@/lib/store";
import type { AppState, Learner } from "@/lib/types";

export async function copyText(text: string, what: string, translate: (key: string, values?: Record<string, unknown>) => string) {
  try {
    await navigator.clipboard.writeText(text);
    toast.success(translate("{{what}} copied", { what: translate(what) }));
    return true;
  } catch {
    toast(translate("Couldn’t copy automatically. Select it and copy it: {{what}}.", { what: translate(what) }));
    return false;
  }
}

export function ClassroomCodePanel({ state, learner }: { state: AppState; learner: Learner }) {
  const { t: translate } = useTranslation();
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
      setError(e instanceof ApiError ? translate(e.message) : translate("We couldn’t create a code. Try again."));
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="flex flex-col gap-3 rounded-[14px] border border-border bg-background/60 p-4">
      <div className="flex items-center gap-2">
        <KeyRound className="size-5 text-russet" aria-hidden="true" />
        <h3 className="font-sans text-[16px] font-semibold">{translate("Classroom code for {{name}}", { name: learner.displayName })}</h3>
      </div>
      {current ? (
        <>
          <p className="font-mono text-[32px] font-bold tracking-[0.18em] text-foreground" aria-label={translate("Code {{code}}", { code: current.code.split("").join(" ") })}>
            {formatCode(current.code)}
          </p>
          <p className="text-sm text-muted-foreground">
            {translate("Expires at {{when}}. Works once, on any device. Making a new code cancels this one.", { when: formatDateTime(current.expiresAt) })}
          </p>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={async () => setCopied(await copyText(formatCode(current.code), "Code", translate))}
            >
              <Copy aria-hidden="true" />{" "}{translate("Copy code")}
            </Button>
            <Button variant="ghost" size="sm" onClick={make} pending={pending} pendingLabel={translate("Creating…")}>
              <RefreshCw aria-hidden="true" />{" "}{translate("Make a new code")}
            </Button>
          </div>
          <p role="status" className="text-sm font-medium text-primary">
            {copied ? translate("Code copied.") : ""}
          </p>
        </>
      ) : (
        <>
          <p className="text-[15px] text-muted-foreground">
            {translate("Your child types this code on the Student sign-in screen. It lasts {{minutes}} minutes and works once.", { minutes: CODE_TTL_MIN })}
          </p>
          <Button onClick={make} pending={pending} pendingLabel={translate("Creating code…")} className="self-start">
            {translate("Create classroom code")}
          </Button>
        </>
      )}
      {error ? <Alert tone="error">{translate(error)}</Alert> : null}
    </div>
  );
}

export function EnterClassroomButton({ learner, variant = "primary" }: { learner: Learner; variant?: "primary" | "secondary" }) {
  const { t: translate } = useTranslation();
  const { run, replace } = useAuthProgress();
  const [open, setOpen] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  return (
    <>
      <Button variant={variant} onClick={() => setOpen(true)}>
        <LogIn aria-hidden="true" />{" "}{translate("Enter classroom")}
      </Button>
      {error ? <Alert tone="error">{translate(error)}</Alert> : null}
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title={translate("Open the classroom for {{name}} on this device?", { name: learner.displayName })}
        description={translate("Student mode replaces your family access in this browser. To come back to payments and settings, sign in again with your email.")}
        confirmLabel={translate("Enter as {{name}}", { name: learner.displayName })}
        cancelLabel={translate("Stay here")}
        onConfirm={() => {
          setOpen(false);
          setError(null);
          void run("Opening classroom…", async () => {
            await enterClassroomAsFamily(learner.id);
            focusNextHeading();
            replace("/learn");
          }).catch((error) => {
            setError(error instanceof ApiError ? error.message : translate("We couldn’t open the classroom. Try again."));
          });
        }}
      />
    </>
  );
}

/** Optional summary: loads separately and fails locally with Retry (spec 07). */
export function WeeklySummary({ state, learner }: { state: AppState; learner: Learner }) {
  const { t: translate } = useTranslation();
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
          {translate("Learning this week")}
        </h2>
        {status === "ready" ? <p className="text-sm text-muted-foreground">{translate("Updated {{date}}", { date: formatDateTime(loadedAt) })}</p> : null}
      </div>
      {status === "loading" ? (
        <div className="grid gap-4 sm:grid-cols-2" role="status" aria-label={translate("Loading weekly summary")}>
          <div className="h-32 rounded-[12px] bg-[#e7dccb]" />
          <div className="h-32 rounded-[12px] bg-[#e7dccb]" />
        </div>
      ) : status === "error" ? (
        <Alert tone="warning" title={translate("The weekly summary didn’t load")} action={<Button size="sm" variant="secondary" onClick={load}>{translate("Retry")}</Button>}>
          {translate("Enrollment and the classroom still work as normal.")}
        </Alert>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-3 rounded-[12px] border border-border p-4">
              <p className="text-sm font-semibold uppercase tracking-wider text-russet">{translate("Arabic")}</p>
              <dl className="grid grid-cols-[1fr_auto] gap-y-1 text-[15px]">
                <dt>{translate("Words practiced")}</dt>
                <dd className="font-semibold">{v.practised}</dd>
                <dt>{translate("Recalled without help")}</dt>
                <dd className="font-semibold">{v.independent}</dd>
              </dl>
              <ProgressBar value={v.independent} max={Math.max(v.practised, 1)} label={translate("Words recalled without help, out of words practiced")} />
            </div>
            <div className="flex flex-col gap-3 rounded-[12px] border border-border p-4">
              <p className="text-sm font-semibold uppercase tracking-wider text-russet">{translate("Qur’an")}</p>
              <dl className="grid grid-cols-[1fr_auto] gap-y-1 text-[15px]">
                <dt>{translate("Reading tasks reviewed")}</dt>
                <dd className="font-semibold">{q.count}</dd>
                <dt>{translate("Stories read (separate)")}</dt>
                <dd className="font-semibold">{storiesRead}</dd>
              </dl>
            </div>
          </div>
          {newFeedback ? (
            <p className="text-[15px] font-medium text-primary">
              {translate(newFeedback === 1 ? "{{count}} new piece of teacher feedback waiting in the classroom." : "{{count}} new pieces of teacher feedback waiting in the classroom.", { count: newFeedback })}
            </p>
          ) : null}
          <button
            type="button"
            aria-expanded={details}
            onClick={() => setDetails((d) => !d)}
            className="min-h-11 self-start text-[15px] font-semibold text-primary underline underline-offset-4"
          >
            {details ? translate("Hide details") : translate("Show details")}
          </button>
          {details ? (
            <div className="fade-in flex flex-col gap-3 text-[15px]">
              <p>
                <strong>{translate("Arabic feedback:")}</strong>{" "}
                {arabicFeedback?.feedback ? `“${arabicFeedback.feedback.nextStep}”` : translate("No Arabic feedback yet this week.")}
              </p>
              <p>
                <strong>{translate("Qur’an next step:")}</strong> {q.latestNextStep ? `“${q.latestNextStep}”` : translate("Your teacher will share one after the first reading check.")}
              </p>
              <p className="text-muted-foreground">
                {v.hintAssisted > 0
                  ? translate(v.hintAssisted === 1 ? "1 word was answered with a hint and will come up again for independent recall." : "{{number}} words were answered with a hint and will come up again for independent recall.", { number: v.hintAssisted })
                  : translate("No hint-assisted words waiting for review.")}
              </p>
            </div>
          ) : null}
        </>
      )}
    </section>
  );
}

export function PaymentInstructions({ enrollmentId, reference, amount, deadline }: { enrollmentId: string; reference: string; amount: string; deadline?: string }) {
  const { t: translate } = useTranslation();
  const [copied, setCopied] = React.useState(false);
  return (
    <div className="flex flex-col gap-3 rounded-[14px] border border-border bg-background/60 p-3 sm:p-4">
      <h3 className="font-sans text-[16px] font-semibold">{translate("Payment instructions")}</h3>
      <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 sm:gap-x-4 gap-y-2 text-[15px]">
        <dt className="text-muted-foreground">{translate("Amount")}</dt>
        <dd className="font-semibold">{amount}</dd>
        <dt className="text-muted-foreground">{translate("Method")}</dt>
        <dd>{translate("Bank transfer")}</dd>
        <dt className="text-muted-foreground">{translate("Account name")}</dt>
        <dd>{PILOT.bank.accountName}</dd>
        <dt className="text-muted-foreground">{translate("Account no.")}</dt>
        <dd className="font-mono">{PILOT.bank.accountNumber}</dd>
        <dt className="text-muted-foreground">{translate("Routing no.")}</dt>
        <dd className="font-mono">{PILOT.bank.routingNumber}</dd>
        {deadline ? (
          <>
            <dt className="text-muted-foreground">{translate("Pay by")}</dt>
            <dd>{deadline}</dd>
          </>
        ) : null}
        <dt className="text-muted-foreground">{translate("Reference")}</dt>
        <dd>
          <span className="font-mono font-semibold">{reference}</span>
        </dd>
      </dl>
      <Button size="sm" variant="secondary" className="min-h-11 self-start" onClick={async () => setCopied(await copyText(reference, "Reference", translate))}>
        <Copy aria-hidden="true" />{" "}{translate("Copy reference")}
      </Button>
      <p role="status" className="text-sm font-medium text-primary">
        {copied ? translate("Reference copied.") : ""}
      </p>
      <p className="text-sm text-muted-foreground">
        {translate("Include the reference so the instructor can match your transfer. Confirmation usually takes up to three days. Questions, or a screenshot of your transfer?")}{" "}
        <Link href={`/family/messages?enrollment=${enrollmentId}`} className="font-medium underline">
          {translate("Message the teacher")}
        </Link>
      </p>
    </div>
  );
}
