"use client";

import * as React from "react";
import { BookOpen, Check, DoorOpen, Sun, Volume2 } from "lucide-react";
import { speak } from "@/lib/speech";
import { cn } from "@/lib/utils";

const options = [
  { id: "book", label: "Book", Icon: BookOpen },
  { id: "sun", label: "Sun", Icon: Sun },
  { id: "door", label: "Door", Icon: DoorOpen },
];

/** Standalone public sample: no sign-in, no classroom data, explicit audio only. */
export function SampleWord() {
  const [choice, setChoice] = React.useState<string | null>(null);
  const [checked, setChecked] = React.useState(false);
  const [audioNote, setAudioNote] = React.useState<string | null>(null);
  const correct = choice === "book";

  return (
    <div className="mt-2 flex flex-col gap-5 rounded-[20px] border border-border bg-card p-5 sm:p-7">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-sm text-muted-foreground">Listen and choose the picture</p>
          <p lang="ar" dir="rtl" className="arabic-learning mt-1 text-[40px] leading-[60px] text-foreground">
            كِتَابٌ
          </p>
          <p className="text-sm text-muted-foreground">kitābun</p>
        </div>
        <button
          type="button"
          onClick={() => {
            const ok = speak("كِتَابٌ", "ar");
            setAudioNote(ok ? null : "Audio isn’t available on this device. Read the word above instead.");
          }}
          className="inline-flex min-h-12 items-center gap-2 rounded-full border-[1.5px] border-foreground/70 px-5 font-semibold hover:bg-background"
        >
          <Volume2 className="size-5" aria-hidden="true" /> Play word
        </button>
      </div>
      {audioNote ? <p className="text-sm text-muted-foreground" role="status">{audioNote}</p> : null}
      <fieldset>
        <legend className="sr-only">Choose the picture for the word</legend>
        <div className="grid grid-cols-3 gap-3">
          {options.map(({ id, label, Icon }) => (
            <label
              key={id}
              className={cn(
                "flex min-h-24 cursor-pointer flex-col items-center justify-center gap-2 rounded-[14px] border-[1.5px] border-border bg-background/60 p-3 text-[15px] font-medium has-[:checked]:border-primary has-[:checked]:bg-accent has-[:focus-visible]:outline-[3px] has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ring",
              )}
            >
              <input
                type="radio"
                name="sample"
                value={id}
                className="sr-only"
                checked={choice === id}
                onChange={() => {
                  setChoice(id);
                  setChecked(false);
                }}
              />
              <Icon className="size-8 text-russet" aria-hidden="true" />
              {label}
            </label>
          ))}
        </div>
      </fieldset>
      <div className="flex flex-wrap items-center gap-4">
        <button
          type="button"
          disabled={!choice}
          onClick={() => setChecked(true)}
          className="inline-flex min-h-12 items-center rounded-full bg-primary px-6 font-semibold text-white disabled:opacity-50"
        >
          Check answer
        </button>
        <p role="status" className="text-[15px]">
          {checked ? (
            correct ? (
              <span className="inline-flex items-center gap-1.5 font-semibold text-primary">
                <Check className="check-reveal size-5" aria-hidden="true" /> Correct — كِتَابٌ means book.
              </span>
            ) : (
              <span className="text-foreground">Not quite. Look for something you read. Try again.</span>
            )
          ) : null}
        </p>
      </div>
    </div>
  );
}
