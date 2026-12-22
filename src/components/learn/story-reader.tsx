"use client";

import { useTranslation } from "react-i18next";
import * as React from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, BookMarked } from "@/components/ui/icons";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { NarrationPlayer } from "@/components/shared/audio-player";
import { OfflineBanner } from "@/components/shared/states";
import { readingMinutes } from "@/content/stories";
import { markStoryRead } from "@/lib/actions";
import { formatYmd } from "@/lib/dates";
import { ApiError } from "@/lib/store";
import type { Story } from "@/lib/types";

export function StoryReader({
  story,
  readAt,
  learnerId,
  prev,
  next,
  eyebrow,
  headingLevel = 1,
  preview,
}: {
  story: Story;
  readAt?: string;
  learnerId?: string;
  prev?: Story;
  next?: Story;
  eyebrow: string;
  headingLevel?: 1 | 2;
  preview?: boolean;
}) {
  const { t: translate } = useTranslation();
  const [pending, setPending] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const H = `h${headingLevel}` as "h1";
  const fullText = `${story.title}. ${story.paragraphs.join(" ")} Think about it: ${story.question}`;

  async function markRead() {
    if (!learnerId) return;
    setPending(true);
    setError(null);
    try {
      await markStoryRead(learnerId, story.id);
    } catch (e) {
      setError(e instanceof ApiError ? translate(e.message) : translate("That didn’t save. Try again."));
    } finally {
      setPending(false);
    }
  }

  return (
    <article className="mx-auto flex w-full max-w-[680px] flex-col gap-6">
      <OfflineBanner>{translate("You’re offline. You can keep reading this story. Marking it as read will work when you reconnect.")}</OfflineBanner>
      <header className="flex flex-col gap-2">
        <p className="text-sm font-semibold uppercase tracking-[0.12em] text-russet">{eyebrow}</p>
        <H tabIndex={-1} className="font-display text-[32px] font-semibold leading-[38px] lg:text-[44px] lg:leading-[52px]">
          {story.title}
        </H>
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[15px] text-muted-foreground">
          {story.series ? (
            <Badge tone="russet">
              {story.series.name} · {translate("Part {{number}}", { number: story.series.part })}
            </Badge>
          ) : null}
          <span>{translate("About {{minutes}} minutes", { minutes: readingMinutes(story.paragraphs) })}</span>
          {story.date ? <span>· {formatYmd(story.date)}</span> : null}
        </p>
        <p className="inline-flex items-center gap-2 text-[15px]">
          <BookMarked className="size-4 text-russet" aria-hidden="true" />
          <span>
            <span className="text-muted-foreground">{translate("Reference: ")}</span>
            {story.reference}
          </span>
        </p>
      </header>

      <NarrationPlayer narration={story.narration} text={fullText} title={story.title} />

      <div className="flex flex-col gap-5 text-[18px] leading-[30px]">
        {story.paragraphs.map((p, i) => (
          <p key={i}>{p}</p>
        ))}
      </div>

      {story.keyWords.length ? (
        <section aria-labelledby={`kw-${story.id}`} className="flex flex-col gap-2">
          <h2 id={`kw-${story.id}`} className="font-sans text-[15px] font-semibold uppercase tracking-wider text-muted-foreground">
            {translate("Words from the story")}
          </h2>
          <ul className="flex flex-wrap gap-3">
            {story.keyWords.map((k) => (
              <li key={k.ar} className="flex items-center gap-3 rounded-[14px] border border-border bg-card px-4 py-2">
                <span lang="ar" dir="rtl" className="arabic-learning">
                  {k.ar}
                </span>
                <span className="text-[15px]">{k.en}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section aria-labelledby={`think-${story.id}`} className="flex flex-col gap-2 rounded-[16px] bg-accent p-5">
        <h2 id={`think-${story.id}`} className="font-display text-[22px] font-semibold text-primary">
          {translate("Think about it")}
        </h2>
        <p className="text-[17px]">{story.question}</p>
        <p className="text-sm text-muted-foreground">{translate("Talk about it with your family. Your thoughts are just for you.")}</p>
      </section>

      {!preview && learnerId ? (
        <div className="flex flex-col gap-2">
          {readAt ? (
            <p role="status" className="fade-in text-[17px] font-semibold text-primary">
              {translate("Marked as read")}
            </p>
          ) : (
            <Button size="child" className="self-start" onClick={markRead} pending={pending} pendingLabel={translate("Saving…")}>
              {translate("Mark as read")}
            </Button>
          )}
          {error ? <Alert tone="error" action={<Button size="sm" onClick={markRead}>{translate("Try again")}</Button>}>{error}</Alert> : null}
        </div>
      ) : null}

      {prev || next ? (
        <nav aria-label={translate("More from this series")} className="flex flex-col gap-3 border-t border-border pt-5 sm:flex-row sm:justify-between">
          {prev ? (
            <Link href={`/learn/stories/${prev.slug}`} className="inline-flex min-h-12 items-center gap-2 font-semibold text-primary underline underline-offset-4">
              <ArrowLeft className="directional-icon size-4" aria-hidden="true" /> {translate("Part {{number}}: {{title}}", { number: prev.series?.part, title: prev.title })}
            </Link>
          ) : (
            <span />
          )}
          {next ? (
            <Link href={`/learn/stories/${next.slug}`} className="inline-flex min-h-12 items-center gap-2 font-semibold text-primary underline underline-offset-4">
              {translate("Part {{number}}: {{title}}", { number: next.series?.part, title: next.title })} <ArrowRight className="directional-icon size-4" aria-hidden="true" />
            </Link>
          ) : null}
        </nav>
      ) : null}
    </article>
  );
}
