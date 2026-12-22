"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";

const MuxPlayer = dynamic(() => import("@mux/mux-player-react"), { ssr: false });
type Playback = { status: "ready"; playbackId: string; tokens: { playback: string; thumbnail: string; storyboard: string } } | { status: "idle" | "loading" | "preparing" | "failed" };

export function MaterialVideo({ url, name, remote }: { url: string; name: string; remote: boolean }) {
  const { t } = useTranslation();
  const [state, setState] = useState<Playback>({ status: "idle" });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!attempt) return;
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    async function check() {
      try {
        const res = await fetch(url, { cache: "no-store", signal: controller.signal });
        if (!res.ok) throw new Error();
        const { data }: { data: Playback } = await res.json();
        if (controller.signal.aborted) return;
        if (data.status === "preparing") timer = setTimeout(check, 5000);
        else if (data.status !== "ready" || !data.playbackId || !data.tokens?.playback) throw new Error();
        setState(data);
      } catch {
        if (!controller.signal.aborted) setState({ status: "failed" });
      }
    }
    void check();
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [attempt, url]);

  return (
    <div className="grid w-full min-w-0 gap-2">
      <p className="line-clamp-2 font-medium wrap-anywhere">{name}</p>
      {!remote || state.status === "ready" ? (
        <MuxPlayer
          {...(state.status === "ready" ? { playbackId: state.playbackId, tokens: state.tokens, autoPlay: true } : { src: url })}
          streamType="on-demand"
          playsInline
          disableTracking
          preload="metadata"
          aria-label={name}
          className="aspect-video w-full overflow-hidden rounded-xl"
          onError={() => setState({ status: "failed" })}
        />
      ) : state.status === "idle" || state.status === "failed" ? (
        <Button variant="secondary" onClick={() => {
          setState({ status: "loading" });
          setAttempt((a) => a + 1);
        }}>
          {t(state.status === "idle" ? "Play video" : "Video unavailable. Try again")}
        </Button>
      ) : (
        <p role="status">{t(state.status === "loading" ? "Loading video…" : "Processing video…")}</p>
      )}
    </div>
  );
}
