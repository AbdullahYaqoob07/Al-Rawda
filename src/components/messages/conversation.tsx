"use client";

import { useTranslation } from "react-i18next";
import * as React from "react";
import Link from "next/link";
import { toast } from "sonner";
import { ArrowLeft, Copy, Landmark, Paperclip, SendHorizontal, X } from "@/components/ui/icons";
import { AttachmentLink, FileKindIcon, fileMeta } from "@/components/files/file-ui";
import { EnrollmentStatusBadge } from "@/components/shared/states";
import { usePrefersReducedMotion } from "@/components/shared/motion";
import { Button, buttonVariants } from "@/components/ui/button";
import { FieldError } from "@/components/ui/field";
import { Checkbox, Textarea } from "@/components/ui/input";
import { ConfirmDialog } from "@/components/ui/overlays";
import { PILOT } from "@/content/pilot";
import { confirmEnrollment, markThreadRead, sendMessage } from "@/lib/actions";
import { cohortToday, formatYmd, toCohortDate } from "@/lib/dates";
import { acceptAttr, CHAT_FILES, checkFiles } from "@/lib/files";
import { previewOf, threadMessages, type Conversation } from "@/lib/messages";
import { ApiError } from "@/lib/store";
import type { AppState, ChatMessage, Enrollment } from "@/lib/types";
import { cn, formatMoney } from "@/lib/utils";

type Viewer = "family" | "teacher";

const timeFmt = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit", timeZone: PILOT.timezone });

function dayLabel(iso: string) {
  const ymd = toCohortDate(new Date(iso));
  const today = cohortToday();
  if (ymd === today) return "Today";
  const y = new Date(`${today}T12:00:00Z`);
  y.setUTCDate(y.getUTCDate() - 1);
  if (ymd === y.toISOString().slice(0, 10)) return "Yesterday";
  return formatYmd(ymd);
}

function shortWhen(iso: string) {
  const label = dayLabel(iso);
  return label === "Today" ? timeFmt.format(new Date(iso)) : label === "Yesterday" ? "Yesterday" : formatYmd(toCohortDate(new Date(iso)), { month: "short", day: "numeric" });
}

/* ---------------- Inbox ---------------- */

export function ConversationList({
  items,
  selectedId,
  onSelect,
  viewer,
}: {
  items: Conversation[];
  selectedId?: string;
  onSelect: (enrollmentId: string) => void;
  viewer: Viewer;
}) {
  return (
    <ul className="flex flex-col">
      {items.map((c) => {
        const selected = c.enrollment.id === selectedId;
        const title = viewer === "teacher" ? c.familyName : `${c.learnerName}’s enrollment`;
        return (
          <li key={c.enrollment.id} className="border-b border-border last:border-b-0">
            <button
              type="button"
              onClick={() => onSelect(c.enrollment.id)}
              aria-current={selected ? "true" : undefined}
              className={cn(
                "flex w-full flex-col gap-1 border-s-[3px] px-4 py-3.5 text-start transition-colors duration-[var(--dur-2)]",
                selected ? "border-s-primary bg-background/80" : "border-s-transparent hover:bg-background/50",
              )}
            >
              <span className="flex items-baseline justify-between gap-3">
                <span className={cn("truncate", c.unread ? "font-bold" : "font-semibold")}>{title}</span>
                {c.last ? <span className="shrink-0 text-[12.5px] text-muted-foreground">{shortWhen(c.last.sentAt)}</span> : null}
              </span>
              <span className="flex flex-wrap items-baseline gap-x-2 text-[13px] text-muted-foreground">
                {viewer === "teacher" ? <span>{c.learnerName}</span> : null}
                <span className="font-mono">{c.enrollment.reference}</span>
                <EnrollmentStatusBadge status={c.enrollment.status} />
              </span>
              <span className="flex items-baseline justify-between gap-3">
                <span className={cn("line-clamp-1 text-[14px]", c.unread ? "text-foreground" : "text-muted-foreground")}>{previewOf(c.last)}</span>
                {c.unread ? (
                  <span className="shrink-0 text-[13px] font-bold tabular-nums text-russet">
                    {c.unread} new<span className="sr-only"> message{c.unread === 1 ? "" : "s"}</span>
                  </span>
                ) : null}
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

/* ---------------- Bank details (resolved when read, never stored in the message) ---------------- */

export function BankDetailsCard({ enrollment }: { enrollment: Enrollment }) {
  const [copied, setCopied] = React.useState(false);
  const rows: [string, React.ReactNode][] = [
    ["Account name", PILOT.bank.accountName],
    ["Account no.", <span key="a" className="font-mono">{PILOT.bank.accountNumber}</span>],
    ["Routing no.", <span key="r" className="font-mono">{PILOT.bank.routingNumber}</span>],
    ["Amount", formatMoney(enrollment.amountCents, enrollment.currency)],
    [
      "Reference",
      <span key="ref" className="inline-flex flex-wrap items-center gap-2">
        <span className="font-mono font-semibold">{enrollment.reference}</span>
        <button
          type="button"
          className="inline-flex items-center gap-1 text-[13px] font-semibold text-primary underline-offset-4 hover:underline"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(enrollment.reference);
              setCopied(true);
            } catch {
              setCopied(false);
            }
          }}
        >
          <Copy className="size-3.5" aria-hidden="true" /> {copied ? "Copied" : "Copy"}
        </button>
      </span>,
    ],
  ];
  return (
    <div className="w-full min-w-0 max-w-[400px] rounded-[16px] border border-border border-s-[3px] border-s-primary bg-card p-4">
      <p className="flex items-center gap-2 font-semibold">
        <Landmark className="size-4 text-primary" aria-hidden="true" /> Bank transfer details
      </p>
      <dl className="mt-3 grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1.5 text-[14.5px]">
        {rows.map(([k, v]) => (
          <React.Fragment key={k}>
            <dt className="text-muted-foreground">{k}</dt>
            <dd className="min-w-0 break-words">{v}</dd>
          </React.Fragment>
        ))}
      </dl>
      <p className="mt-3 text-[13px] text-muted-foreground">
        {enrollment.status === "confirmed" ? "Payment confirmed. No transfer is needed." : "Include the reference so the payment can be matched."}
      </p>
    </div>
  );
}

/* ---------------- One message ---------------- */

const KIND_NOTE: Partial<Record<ChatMessage["kind"], string>> = {
  bank_request: "Asked for bank details",
  payment_proof: "Payment proof",
};

function MessageItem({ m, mine, enrollment }: { m: ChatMessage; mine: boolean; enrollment: Enrollment }) {
  const note = KIND_NOTE[m.kind];
  return (
    <li className={cn("pop-in flex max-w-[88%] flex-col gap-1.5 sm:max-w-[75%]", mine ? "items-end self-end" : "items-start self-start")}>
      <p className="text-[12.5px] text-muted-foreground">
        <span className="font-semibold text-foreground">{mine ? "You" : m.authorName}</span> · {timeFmt.format(new Date(m.sentAt))}
        {note ? <span className="font-semibold text-russet"> · {note}</span> : null}
      </p>
      {m.body ? (
        <div
          className={cn(
            "whitespace-pre-wrap break-words rounded-[18px] px-4 py-2.5 text-[15.5px] leading-6",
            mine ? "rounded-ee-[6px] bg-foreground text-[#fff9ef]" : "rounded-es-[6px] border border-border bg-card",
          )}
        >
          {m.body}
        </div>
      ) : null}
      {m.kind === "bank_details" ? <BankDetailsCard enrollment={enrollment} /> : null}
      {m.attachments.length ? (
        <div className={cn("flex w-full flex-col gap-2", mine ? "items-end" : "items-start")}>
          {m.attachments.map((a) => (
            <AttachmentLink key={a.id} asset={a} className="w-full max-w-[340px]" />
          ))}
        </div>
      ) : null}
    </li>
  );
}

/* ---------------- Conversation ---------------- */

export function ConversationView({
  state,
  conv,
  viewer,
  authorName,
  onBack,
  className,
}: {
  state: AppState;
  conv: Conversation;
  viewer: Viewer;
  authorName: string;
  onBack?: () => void;
  className?: string;
}) {
  const { t: translate } = useTranslation();
  const e = conv.enrollment;
  const thread = conv.thread;
  const msgs = threadMessages(state, thread?.id);
  const reduced = usePrefersReducedMotion();
  const logRef = React.useRef<HTMLDivElement>(null);
  const fileRef = React.useRef<HTMLInputElement>(null);
  const textRef = React.useRef<HTMLTextAreaElement>(null);
  const [body, setBody] = React.useState("");
  const [files, setFiles] = React.useState<File[]>([]);
  const [asProof, setAsProof] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [pending, setPending] = React.useState<null | "send" | "bank">(null);
  const [confirmOpen, setConfirmOpen] = React.useState(false);
  const [confirming, setConfirming] = React.useState(false);
  const paying = e.status === "pending" || e.status === "needs_action";
  const ids = React.useId();

  // Read state advances while the conversation is on screen, including messages that arrive from another tab.
  const lastAt = thread?.lastMessageAt;
  React.useEffect(() => {
    if (!thread) return;
    // Only when the conversation is actually on screen: on small screens the inbox shows instead.
    const mark = () => {
      const shown = (logRef.current?.getClientRects().length ?? 0) > 0;
      if (shown && document.visibilityState === "visible") markThreadRead(thread.id, viewer);
    };
    mark();
    document.addEventListener("visibilitychange", mark);
    window.addEventListener("resize", mark);
    return () => {
      document.removeEventListener("visibilitychange", mark);
      window.removeEventListener("resize", mark);
    };
  }, [thread, lastAt, viewer]);

  const firstScroll = React.useRef(true);
  React.useEffect(() => {
    const el = logRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior: firstScroll.current || reduced ? "auto" : "smooth" });
    firstScroll.current = false;
  }, [msgs.length, reduced]);

  function addFiles(list: FileList | File[] | null) {
    const picked = Array.from(list ?? []);
    if (!picked.length) return;
    const problem = checkFiles(picked, files.length, CHAT_FILES);
    setError(problem);
    if (!problem) setFiles((f) => [...f, ...picked]);
  }

  async function send(ev?: React.FormEvent) {
    ev?.preventDefault();
    if (pending) return;
    setPending("send");
    setError(null);
    try {
      await sendMessage({
        enrollmentId: e.id,
        author: viewer,
        authorName,
        kind: viewer === "family" && paying && asProof && files.length ? "payment_proof" : "message",
        body,
        files,
      });
      setBody("");
      setFiles([]);
      setAsProof(true);
      textRef.current?.focus();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "That didn’t send. Your message is still here. Try again.");
    } finally {
      setPending(null);
    }
  }

  async function bankMessage() {
    setPending("bank");
    setError(null);
    try {
      if (viewer === "family") {
        await sendMessage({ enrollmentId: e.id, author: "family", authorName, kind: "bank_request", body: `Could you send the bank transfer details for ${conv.learnerName}’s enrollment?`, files: [] });
      } else {
        await sendMessage({
          enrollmentId: e.id,
          author: "teacher",
          authorName,
          kind: "bank_details",
          body: `Here are the transfer details for ${conv.learnerName}. Please include the reference ${e.reference} so I can match your payment.`,
          files: [],
        });
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "That didn’t send. Try again.");
    } finally {
      setPending(null);
    }
  }

  const days: { label: string; items: ChatMessage[] }[] = [];
  for (const m of msgs) {
    const label = dayLabel(m.sentAt);
    if (days.at(-1)?.label === label) days.at(-1)!.items.push(m);
    else days.push({ label, items: [m] });
  }

  return (
    <section aria-labelledby={`${ids}-h`} className={cn("flex min-w-0 flex-col", className)}>
      <header className="flex flex-col gap-3 border-b border-border px-4 py-4 sm:px-6">
        {onBack ? (
          <button type="button" onClick={onBack} className="inline-flex items-center gap-1.5 self-start text-[14px] font-semibold text-primary lg:hidden">
            <ArrowLeft className="directional-icon size-4" aria-hidden="true" /> All conversations
          </button>
        ) : null}
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex min-w-0 flex-col gap-1">
            <h2 id={`${ids}-h`} className="font-display text-[22px] font-semibold leading-tight">
              {viewer === "teacher" ? conv.familyName : "Your teacher"}
            </h2>
            <p className="flex flex-wrap items-baseline gap-x-2 text-[14px] text-muted-foreground">
              <span>{conv.learnerName}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono">{e.reference}</span>
              <span aria-hidden="true">·</span>
              <span>{formatMoney(e.amountCents, e.currency)}</span>
              <span aria-hidden="true">·</span>
              <EnrollmentStatusBadge status={e.status} />
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {paying ? (
              <Button size="sm" variant="secondary" onClick={bankMessage} pending={pending === "bank"} pendingLabel={translate("Sending…")} disabled={!!pending}>
                <Landmark aria-hidden="true" /> {viewer === "family" ? "Ask for bank details" : "Share bank details"}
              </Button>
            ) : null}
            {viewer === "teacher" && paying ? (
              <Button size="sm" onClick={() => setConfirmOpen(true)}>
                {translate("Confirm payment")}
              </Button>
            ) : null}
            {viewer === "teacher" ? (
              <Link href={`/teach/enrollments/${e.id}`} className={buttonVariants({ variant: "ghost", size: "sm" })}>
                Open enrollment
              </Link>
            ) : null}
          </div>
        </div>
      </header>

      <div
        ref={logRef}
        role="log"
        aria-label={`Messages about ${conv.learnerName}’s enrollment`}
        tabIndex={0}
        className="flex h-[min(56dvh,520px)] min-h-[260px] flex-col gap-5 overflow-y-auto overscroll-contain bg-background/45 px-4 py-5 focus-visible:outline-offset-[-3px] sm:px-6"
      >
        {days.length === 0 ? (
          <p className="m-auto max-w-[340px] text-center text-muted-foreground">
            {viewer === "family"
              ? "Ask about payment, send a screenshot of your transfer, or ask anything about the course. Only you and the teacher can see this conversation."
              : `No messages yet. Start the conversation with ${conv.familyName}.`}
          </p>
        ) : (
          days.map((d) => (
            <div key={d.label} className="flex flex-col gap-4">
              <p className="flex items-center gap-3 text-[12.5px] font-semibold uppercase tracking-[0.1em] text-muted-foreground before:h-px before:flex-1 before:bg-border after:h-px after:flex-1 after:bg-border">
                {d.label}
              </p>
              <ul className="flex flex-col gap-4">
                {d.items.map((m) => (
                  <MessageItem key={m.id} m={m} mine={m.author === viewer} enrollment={e} />
                ))}
              </ul>
            </div>
          ))
        )}
      </div>

      <form
        onSubmit={send}
        onDragOver={(ev) => ev.preventDefault()}
        onDrop={(ev) => {
          ev.preventDefault();
          addFiles(ev.dataTransfer.files);
        }}
        className="flex flex-col gap-3 border-t border-border px-4 py-4 sm:px-6"
      >
        {viewer === "family" && paying ? (
          <p className="text-[13.5px] text-muted-foreground">
            Crop screenshots to the transfer itself. Never send passwords, card numbers or one-time codes.
          </p>
        ) : null}
        {files.length ? (
          <ul className="flex flex-wrap gap-2" aria-label="Files to send">
            {files.map((f, i) => (
              <li key={`${f.name}-${i}`} className="pop-in flex max-w-full items-center gap-2 rounded-[12px] border border-border bg-card py-1.5 ps-3 pe-1">
                <FileKindIcon file={{ name: f.name, mediaType: f.type }} className="size-4" />
                <span className="min-w-0">
                  <span className="block max-w-[200px] truncate text-[14px] font-medium">{f.name}</span>
                  <span className="block text-[12px] text-muted-foreground">{fileMeta({ name: f.name, mediaType: f.type, byteCount: f.size })}</span>
                </span>
                <button
                  type="button"
                  onClick={() => setFiles((x) => x.filter((_, j) => j !== i))}
                  className={cn(buttonVariants({ variant: "ghost", size: "icon" }), "size-8")}
                  aria-label={`Remove ${f.name}`}
                >
                  <X aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        ) : null}
        <label htmlFor={`${ids}-body`} className="sr-only">
          Message
        </label>
        <Textarea
          ref={textRef}
          id={`${ids}-body`}
          rows={2}
          value={body}
          maxLength={4000}
          onChange={(ev) => setBody(ev.target.value)}
          onPaste={(ev) => {
            if (ev.clipboardData.files.length) {
              ev.preventDefault();
              addFiles(ev.clipboardData.files);
            }
          }}
          onKeyDown={(ev) => {
            if (ev.key === "Enter" && !ev.shiftKey && !ev.nativeEvent.isComposing) {
              ev.preventDefault();
              void send();
            }
          }}
          placeholder={viewer === "family" ? "Write to the teacher" : `Write to ${conv.familyName}`}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${ids}-err` : undefined}
          className="min-h-[56px] resize-none"
        />
        <FieldError id={`${ids}-err`} role="alert">
          {error}
        </FieldError>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <input
              ref={fileRef}
              type="file"
              multiple
              accept={acceptAttr(CHAT_FILES)}
              className="sr-only"
              tabIndex={-1}
              aria-hidden="true"
              onChange={(ev) => {
                addFiles(ev.target.files);
                ev.target.value = "";
              }}
            />
            <Button type="button" variant="ghost" size="sm" onClick={() => fileRef.current?.click()}>
              <Paperclip aria-hidden="true" /> Attach files
            </Button>
            {viewer === "family" && paying && files.length ? (
              <label className="flex items-center gap-2 text-[14px]">
                <Checkbox checked={asProof} onChange={(ev) => setAsProof(ev.target.checked)} />
                This is proof of my payment
              </label>
            ) : null}
          </div>
          <Button type="submit" pending={pending === "send"} pendingLabel={translate("Sending…")} disabled={!!pending}>
            <SendHorizontal aria-hidden="true" /> Send
          </Button>
        </div>
        <p className="text-[12.5px] text-muted-foreground">Images, PDF or Office files up to 10 MB. Press Enter to send, Shift + Enter for a new line.</p>
      </form>

      {viewer === "teacher" ? (
        <ConfirmDialog
          open={confirmOpen}
          onOpenChange={setConfirmOpen}
          title={`Confirm payment for ${conv.learnerName}?`}
          description={`Only confirm once the transfer of ${formatMoney(e.amountCents, e.currency)} with reference ${e.reference} shows in the account. A screenshot alone isn’t proof.`}
          confirmLabel={translate("Confirm payment")}
          pending={confirming}
          pendingLabel={translate("Confirming…")}
          onConfirm={async () => {
            setConfirming(true);
            try {
              await confirmEnrollment(e.id);
              setConfirmOpen(false);
              toast.success(`Payment confirmed. ${conv.learnerName}’s classroom is open.`);
            } catch (err) {
              toast.error(err instanceof ApiError ? err.message : "That didn’t go through. Try again.");
            } finally {
              setConfirming(false);
            }
          }}
        />
      ) : null}
    </section>
  );
}
