"use client";

import { useTranslation } from "react-i18next";
import * as React from "react";
import { Headphones, Pause, Play, RotateCcw, Square } from "@/components/ui/icons";
import { Button } from "@/components/ui/button";
import { canSpeak, stopSpeaking } from "@/lib/speech";
import type { Story } from "@/lib/types";

/**
 * Narration player (spec 12/18): never autoplays, loads on intent, keeps text
 * available, and offers Try again when audio fails. Supports an audio file or
 * device read-aloud of the retelling.
 */
export function NarrationPlayer({ narration, text, title }: { narration: Story["narration"]; text: string; title: string }) {
  const { t: translate } = useTranslation();
  if (!narration) {
    return (
      <p className="flex items-center gap-2 rounded-[12px] bg-background/70 p-3 text-[15px] text-muted-foreground">
        <Headphones className="size-5" aria-hidden="true" />{" "}{translate("No narration for this story. Read it yourself or with your family.")}
      </p>
    );
  }
  return narration.kind === "file" ? <FileAudio src={narration.src} title={title} /> : <SpeechAudio text={text} />;
}

function fmt(s: number) {
  if (!Number.isFinite(s)) return "0:00";
  return `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
}

function FileAudio({ src, title }: { src: string; title: string }) {
  const { t: translate } = useTranslation();
  const ref = React.useRef<HTMLAudioElement>(null);
  const [requested, setRequested] = React.useState(false);
  const [status, setStatus] = React.useState<"idle" | "loading" | "playing" | "paused" | "error">("idle");
  const [time, setTime] = React.useState(0);
  const [dur, setDur] = React.useState(0);
  const resumeAt = React.useRef(0);

  function play() {
    setRequested(true);
    setStatus("loading");
    requestAnimationFrame(() => {
      const a = ref.current;
      if (!a) return;
      if (a.currentTime === 0 && resumeAt.current) a.currentTime = resumeAt.current;
      a.play().catch(() => setStatus("error"));
    });
  }

  function retry() {
    const a = ref.current;
    resumeAt.current = time;
    if (a) a.load();
    play();
  }

  return (
    <div className="flex flex-col gap-3 rounded-[14px] border border-border bg-background/70 p-4">
      <div className="flex flex-wrap items-center gap-3">
        {status === "playing" ? (
          <Button size="child" variant="outline" onClick={() => ref.current?.pause()}>
            <Pause aria-hidden="true" />{" "}{translate("Pause")}
          </Button>
        ) : (
          <Button size="child" variant="outline" onClick={play} pending={status === "loading"} pendingLabel={translate("Loading narration…")} disabled={status === "error"}>
            <Play aria-hidden="true" /> {status === "paused" ? translate("Resume narration") : translate("Play narration")}
          </Button>
        )}
        {requested && dur > 0 ? (
          <label className="flex flex-1 items-center gap-2 text-sm">
            <span className="sr-only">{translate("Seek narration")}</span>
            <input
              type="range"
              min={0}
              max={Math.floor(dur)}
              value={Math.floor(time)}
              onChange={(e) => {
                if (ref.current) ref.current.currentTime = Number(e.target.value);
              }}
              className="min-h-11 flex-1 accent-[#002f1c]"
            />
            <span aria-hidden="true">
              {fmt(time)} / {fmt(dur)}
            </span>
          </label>
        ) : null}
      </div>
      {status === "error" ? (
        <div role="alert" className="flex flex-wrap items-center gap-3 text-[15px]">
          <span>
            <strong>{translate("Audio couldn’t load.")}</strong>{" "}{translate("The full story is below.")}
          </span>
          <Button size="sm" variant="secondary" onClick={retry}>
            <RotateCcw aria-hidden="true" />{" "}{translate("Try again")}
          </Button>
        </div>
      ) : null}
      {requested ? (
        <audio
          ref={ref}
          src={src}
          preload="none"
          aria-label={translate("Narration: {{title}}", { title })}
          onPlaying={() => setStatus("playing")}
          onPause={() => setStatus((s) => (s === "error" ? s : "paused"))}
          onEnded={() => setStatus("idle")}
          onError={() => setStatus("error")}
          onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)}
          onLoadedMetadata={(e) => setDur(e.currentTarget.duration)}
        />
      ) : null}
    </div>
  );
}

function SpeechAudio({ text }: { text: string }) {
  const { t: translate } = useTranslation();
  const [status, setStatus] = React.useState<"idle" | "playing" | "paused" | "unavailable">("idle");
  React.useEffect(() => () => stopSpeaking(), []);

  function play() {
    if (!canSpeak("en")) {
      setStatus("unavailable");
      return;
    }
    const synth = window.speechSynthesis;
    if (status === "paused") {
      synth.resume();
      setStatus("playing");
      return;
    }
    synth.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = "en-US";
    u.rate = 0.92;
    u.onend = () => setStatus("idle");
    u.onerror = () => setStatus("unavailable");
    synth.speak(u);
    setStatus("playing");
  }

  return (
    <div className="flex flex-col gap-3 rounded-[14px] border border-border bg-background/70 p-4">
      <div className="flex flex-wrap items-center gap-3">
        {status === "playing" ? (
          <>
            <Button size="child" variant="outline" onClick={() => { window.speechSynthesis.pause(); setStatus("paused"); }}>
              <Pause aria-hidden="true" />{" "}{translate("Pause")}
            </Button>
            <Button size="child" variant="ghost" onClick={() => { stopSpeaking(); setStatus("idle"); }}>
              <Square aria-hidden="true" />{" "}{translate("Stop")}
            </Button>
          </>
        ) : (
          <Button size="child" variant="outline" onClick={play}>
            <Play aria-hidden="true" /> {status === "paused" ? translate("Resume narration") : translate("Play narration")}
          </Button>
        )}
        <span className="text-sm text-muted-foreground">{translate("Read aloud by your device’s voice")}</span>
      </div>
      {status === "unavailable" ? (
        <div role="alert" className="flex flex-wrap items-center gap-3 text-[15px]">
          <span>
            <strong>{translate("Audio couldn’t load")}</strong>{" "}{translate("on this device. The full story is below.")}
          </span>
          <Button size="sm" variant="secondary" onClick={() => { setStatus("idle"); setTimeout(play, 0); }}>
            <RotateCcw aria-hidden="true" />{" "}{translate("Try again")}
          </Button>
        </div>
      ) : null}
    </div>
  );
}
