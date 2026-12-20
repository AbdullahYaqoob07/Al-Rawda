"use client";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";

export function MaterialVideo({ url, name }: { url: string; name: string }) {
  const { t } = useTranslation();
  const video = useRef<HTMLVideoElement>(null);
  const [state, setState] = useState<"idle" | "loading" | "preparing" | "ready" | "failed">("idle");
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const el = video.current;
    if (!el || !attempt) return;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    let destroy: (() => void) | undefined;
    async function check(player: HTMLVideoElement) {
      const res = await fetch(url, { cache: "no-store" });
      if (!res.ok) throw new Error();
      const { data } = (await res.json()) as { data: { status: string; url?: string } };
      if (stopped) return;
      if (data.status === "preparing") {
        setState("preparing");
        timer = setTimeout(() => check(player).catch(fail), 5000);
        return;
      }
      if (!data.url) throw new Error();
      if (player.canPlayType("application/vnd.apple.mpegurl")) player.src = data.url;
      else {
        const { default: Hls } = await import("hls.js");
        if (stopped) return;
        if (!Hls.isSupported()) throw new Error();
        const hls = new Hls();
        destroy = () => hls.destroy();
        hls.on(Hls.Events.ERROR, (_, info) => {
          if (info.fatal) fail();
        });
        hls.loadSource(data.url);
        hls.attachMedia(player);
      }
      setState("ready");
      void player.play().catch(() => {});
    }
    function fail() {
      if (!stopped) setState("failed");
    }
    void check(el).catch(fail);
    return () => {
      stopped = true;
      clearTimeout(timer);
      destroy?.();
      el.removeAttribute("src");
    };
  }, [attempt, url]);
  return (
    <div className="grid gap-2">
      <p className="truncate font-medium">{name}</p>
      <video
        hidden={state !== "ready"}
        ref={video}
        controls
        playsInline
        aria-label={name}
        className="w-full rounded-xl"
        onError={() => setState("failed")}
      />
      {state === "idle" || state === "failed" ? (
        <Button
          variant="secondary"
          onClick={() => {
            setState("loading");
            setAttempt((a) => a + 1);
          }}
        >
          {t(state === "idle" ? "Play video" : "Video unavailable. Try again")}
        </Button>
      ) : state !== "ready" ? (
        <p role="status">{t(state === "loading" ? "Loading video…" : "Processing video…")}</p>
      ) : null}
    </div>
  );
}
