"use client";

import { useTranslation } from "react-i18next";
import * as React from "react";
import { BookOpen, Check, DoorOpen, Sun, Volume2 } from "@/components/ui/icons";
import { speak } from "@/lib/speech";
import { cn } from "@/lib/utils";

const options = [
  { id: "book", label: "Book", Icon: BookOpen },
  { id: "sun", label: "Sun", Icon: Sun },
  { id: "door", label: "Door", Icon: DoorOpen },
];

/** Standalone public sample: no sign-in, no classroom data, explicit audio only. */
export function SampleWord() {
  const { t: translate } = useTranslation();
  const [choice, setChoice] = React.useState<string | null>(null);
  const [checked, setChecked] = React.useState(false);
  const [audioNote, setAudioNote] = React.useState<string | null>(null);
  const correct = choice === "book";

  return (
    <div className="card-surface flex flex-col gap-4 p-4 sm:p-5">
      <p className="text-sm text-muted-foreground">{translate("Listen and choose the picture")}</p>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p lang="ar" dir="rtl" className="arabic-learning text-[40px] leading-[52px] text-foreground">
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
          <Volume2 className="size-5" aria-hidden="true" />{" "}{translate("Play word")}
        </button>
      </div>
      {audioNote ? <p className="text-sm text-muted-foreground" role="status">{translate(audioNote)}</p> : null}
      <fieldset>
        <legend className="sr-only">{translate("Choose the picture for the word")}</legend>
        <div className="grid grid-cols-3 gap-2">
          {options.map(({ id, label, Icon }) => (
            <label
              key={id}
              className={cn(
                "flex min-h-20 cursor-pointer flex-col items-center justify-center gap-1.5 rounded-lg border border-border bg-background/60 px-1 py-2 text-[15px] font-medium has-[:checked]:border-primary has-[:checked]:bg-accent has-[:focus-visible]:outline-[3px] has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ring",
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
              <Icon className="size-8 text-primary" aria-hidden="true" />
              {translate(label)}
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
          {translate("Check answer")}
        </button>
        <p role="status" className="text-[15px]">
          {checked ? (
            correct ? (
              <span className="inline-flex items-center gap-1.5 font-semibold text-primary">
                <Check className="check-reveal size-5" aria-hidden="true" />{" "}{translate("Correct — كِتَابٌ means book.")}
              </span>
            ) : (
              <span className="text-foreground">{translate("Not quite. Look for something you read. Try again.")}</span>
            )
          ) : null}
        </p>
      </div>
    </div>
  );
}
