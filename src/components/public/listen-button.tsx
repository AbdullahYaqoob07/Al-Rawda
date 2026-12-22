"use client";

import { useTranslation } from "react-i18next";
import * as React from "react";
import { Pause, Play } from "@/components/ui/icons";
import { speak, stopSpeaking } from "@/lib/speech";

/** Explicit device read-aloud for public samples. Never autoplays; text stays on screen. */
export function ListenButton({ text }: { text: string }) {
  const { t: translate, i18n } = useTranslation();
  const [playing, setPlaying] = React.useState(false);
  const [note, setNote] = React.useState<string | null>(null);
  React.useEffect(() => () => stopSpeaking(), []);
  return (
    <div className="flex flex-col gap-1">
      <button
        type="button"
        aria-pressed={playing}
        onClick={() => {
          if (playing) {
            stopSpeaking();
            setPlaying(false);
            return;
          }
          const ok = speak(text, i18n.language === "ar" ? "ar" : "en", { onEnd: () => setPlaying(false) });
          if (ok) setPlaying(true);
          else setNote("Read-aloud isn’t available on this device. The full story is below.");
        }}
        className="inline-flex min-h-12 items-center gap-2 self-start rounded-full border-[1.5px] border-foreground/70 px-5 font-semibold hover:bg-background"
      >
        {playing ? <Pause className="size-5" aria-hidden="true" /> : <Play className="size-5" aria-hidden="true" />}
        {playing ? translate("Stop listening") : translate("Listen to the story")}
      </button>
      {note ? (
        <p role="status" className="text-sm text-muted-foreground">
          {translate(note)}
        </p>
      ) : null}
    </div>
  );
}
