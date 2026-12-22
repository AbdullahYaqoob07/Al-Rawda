"use client";

import { useTranslation } from "react-i18next";
import * as React from "react";
import { Mic, Pause, Play, RotateCcw, Square, Trash2, Upload } from "@/components/ui/icons";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";

export interface RecordingValue {
  name: string;
  source: "recorded" | "uploaded" | "in_class";
  sizeKb?: number;
}

const ACCEPT = ["audio/mpeg", "audio/mp4", "audio/x-m4a", "audio/wav", "audio/x-wav", "audio/webm", "audio/ogg"];
const MAX_MB = 10;

/**
 * Optional recording (spec 11): mic access only on a deliberate tap, a temporary
 * preview, explicit submit elsewhere, and an upload or in-class alternative.
 * The audio itself stays in this page's memory; only metadata is saved.
 */
export function RecordingInput({ value, onChange }: { value: RecordingValue | null; onChange: (v: RecordingValue | null) => void }) {
  const { t: translate } = useTranslation();
  const [phase, setPhase] = React.useState<"idle" | "recording" | "ready">(value?.source === "recorded" ? "ready" : "idle");
  const [micError, setMicError] = React.useState<string | null>(null);
  const [fileError, setFileError] = React.useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = React.useState<string | null>(null);
  const [playing, setPlaying] = React.useState(false);
  const [uploadPct, setUploadPct] = React.useState<number | null>(null);
  const recRef = React.useRef<MediaRecorder | null>(null);
  const chunks = React.useRef<Blob[]>([]);
  const audioRef = React.useRef<HTMLAudioElement>(null);
  const fileRef = React.useRef<HTMLInputElement>(null);

  React.useEffect(() => () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
  }, [previewUrl]);

  async function start() {
    setMicError(null);
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setMicError(translate("Recording isn’t available on this device. You can upload a recording or read in class instead."));
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const rec = new MediaRecorder(stream);
      chunks.current = [];
      rec.ondataavailable = (e) => chunks.current.push(e.data);
      rec.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunks.current, { type: rec.mimeType || "audio/webm" });
        if (previewUrl) URL.revokeObjectURL(previewUrl);
        setPreviewUrl(URL.createObjectURL(blob));
        setPhase("ready");
        onChange({ name: "My reading (recorded)", source: "recorded", sizeKb: Math.max(1, Math.round(blob.size / 1024)) });
      };
      recRef.current = rec;
      rec.start();
      setPhase("recording");
    } catch {
      setMicError(translate("Microphone access was blocked. You can upload a recording or read in class instead."));
    }
  }

  function stop() {
    recRef.current?.stop();
  }

  function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    setFileError(null);
    const f = e.target.files?.[0];
    if (!f) return;
    if (!ACCEPT.includes(f.type)) {
      setFileError(translate("That file isn’t a supported audio type. Use MP3, M4A, WAV, WebM or OGG."));
      e.target.value = "";
      return;
    }
    if (f.size > MAX_MB * 1024 * 1024) {
      setFileError(translate("That file is larger than {{MAX_MB}} MB. Try a shorter recording.", { MAX_MB }));
      e.target.value = "";
      return;
    }
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(URL.createObjectURL(f));
    setUploadPct(0);
    let pct = 0;
    const t = setInterval(() => {
      pct += 25;
      setUploadPct(pct);
      if (pct >= 100) {
        clearInterval(t);
        setUploadPct(null);
        onChange({ name: f.name, source: "uploaded", sizeKb: Math.round(f.size / 1024) });
      }
    }, 150);
  }

  function remove() {
    onChange(null);
    setPhase("idle");
    setPlaying(false);
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(null);
    if (fileRef.current) fileRef.current.value = "";
  }

  return (
    <div className="flex flex-col gap-4 rounded-[14px] border border-border bg-background/60 p-4">
      <div>
        <p className="font-semibold">{translate("Optional recording")}</p>
        <p className="text-sm text-muted-foreground">{translate("Only your teacher can hear it. You can also skip this and read in class.")}</p>
      </div>

      {value?.source === "in_class" ? (
        <div className="flex flex-wrap items-center gap-3">
          <p>{translate("You’ll read to your teacher in class.")}</p>
          <Button size="sm" variant="ghost" onClick={remove}>{translate("Change")}</Button>
        </div>
      ) : (
        <>
          <div className="flex flex-wrap gap-3">
            {phase === "idle" && !value ? (
              <Button size="child" variant="outline" onClick={start}>
                <Mic aria-hidden="true" />{" "}{translate("Record")}
              </Button>
            ) : null}
            {phase === "recording" ? (
              <Button size="child" variant="destructive" onClick={stop}>
                <Square aria-hidden="true" />{" "}{translate("Stop")}
              </Button>
            ) : null}
            {phase === "ready" && previewUrl ? (
              <>
                <Button
                  size="child"
                  variant="outline"
                  onClick={() => {
                    const a = audioRef.current;
                    if (!a) return;
                    if (playing) a.pause();
                    else void a.play();
                  }}
                >
                  {playing ? <Pause aria-hidden="true" /> : <Play aria-hidden="true" />} {playing ? translate("Pause") : translate("Play back")}
                </Button>
                <Button size="child" variant="ghost" onClick={() => { remove(); void start(); }}>
                  <RotateCcw aria-hidden="true" />{" "}{translate("Replace")}
                </Button>
              </>
            ) : null}
          </div>
          {phase === "recording" ? <p role="status" className="font-semibold text-destructive">{translate("Recording… press Stop when you finish.")}</p> : null}
          {previewUrl ? <audio ref={audioRef} src={previewUrl} preload="none" onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onEnded={() => setPlaying(false)} /> : null}
          {micError ? <Alert tone="warning">{micError}</Alert> : null}

          <div className="flex flex-col gap-2">
            <label htmlFor="rec-upload" className="text-[15px] font-semibold">
              {translate("Or upload a recording")}
            </label>
            <p id="rec-upload-desc" className="text-sm text-muted-foreground">
              {translate("MP3, M4A, WAV, WebM or OGG, up to {{MAX_MB}} MB.", { MAX_MB })}
            </p>
            <div className="flex items-center gap-2">
              <Upload className="size-5 text-muted-foreground" aria-hidden="true" />
              <input
                ref={fileRef}
                id="rec-upload"
                type="file"
                accept={ACCEPT.join(",")}
                aria-describedby="rec-upload-desc"
                onChange={onFile}
                className="min-h-12 w-full max-w-sm text-[15px] file:me-3 file:min-h-11 file:rounded-[10px] file:border file:border-input file:bg-card file:px-3 file:font-semibold"
              />
            </div>
            {fileError ? <Alert tone="error">{fileError}</Alert> : null}
            {uploadPct !== null ? (
              <p className="text-sm" aria-live="off">
                {translate("Preparing… {{uploadPct}}%", { uploadPct })}
              </p>
            ) : null}
          </div>

          {value ? (
            <div className="flex flex-wrap items-center gap-3 rounded-[12px] border border-border bg-card p-3">
              <p role="status" className="flex-1 text-[15px]">
                {translate("Ready to send:")}{" "}<strong>{value.name}</strong>
                {value.sizeKb ? translate(" ({{sizeKb}} KB)", { sizeKb: value.sizeKb }) : ""}
              </p>
              <Button size="sm" variant="ghost" onClick={remove} aria-label={translate("Remove {{name}}", { name: value.name })}>
                <Trash2 aria-hidden="true" />{" "}{translate("Remove")}
              </Button>
            </div>
          ) : (
            <button type="button" onClick={() => onChange({ name: "Reading in class", source: "in_class" })} className="inline-flex min-h-11 items-center self-start text-[15px] font-medium text-primary underline underline-offset-4">
              {translate("I’ll read in class instead")}
            </button>
          )}
        </>
      )}
    </div>
  );
}
