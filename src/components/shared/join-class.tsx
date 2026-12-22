"use client";

import { useTranslation } from "react-i18next";
import * as React from "react";
import { toast } from "sonner";
import { Video } from "@/components/ui/icons";
import { buttonVariants } from "@/components/ui/button";
import { recordJoin } from "@/lib/actions";
import { canJoin, joinInfo, opensLabel, relativeUntil } from "@/lib/schedule";
import type { Lesson } from "@/lib/types";
import { cn } from "@/lib/utils";

/**
 * Opens the class's Google Meet in a new tab. The link itself is never shown
 * to learners: the button is the only way in, and it unlocks 10 minutes
 * before the start (or as soon as the teacher opens the class).
 */
export function JoinClassButton({
  lesson,
  learnerId,
  now,
  size = "md",
  tone = "primary",
  className,
  showStatus = true,
}: {
  lesson: Lesson;
  learnerId?: string;
  now: Date;
  size?: "sm" | "md" | "lg" | "child";
  tone?: "primary" | "inverse";
  className?: string;
  showStatus?: boolean;
}) {
  const { t: translate } = useTranslation();
  const info = joinInfo(lesson, now);
  const open = canJoin(info);

  function join() {
    const win = window.open(lesson.meetingUrl, "_blank");
    if (!win) {
      toast.error(translate("Your browser blocked the class from opening. Allow pop-ups for this site, then press Join class again."));
      return;
    }
    win.opener = null;
    if (learnerId) recordJoin(lesson.id, learnerId);
    toast.success(translate("Opening your class in Google Meet…"));
  }

  if (open) {
    return (
      <div className={cn("flex flex-col gap-1.5", className)}>
        <button
          type="button"
          onClick={join}
          className={cn(
            buttonVariants({ variant: "primary", size }),
            "pop-in gap-2.5",
            tone === "inverse" && "bg-white text-primary hover:bg-[#eef5ef]",
            size === "lg" && "rounded-[14px]",
          )}
        >
          <Video aria-hidden="true" />{" "}{translate("Join class")}
          <span className="sr-only">{translate("(opens Google Meet in a new tab)")}</span>
        </button>
        {showStatus ? (
          <p className={cn("text-[13.5px] font-medium", tone === "inverse" ? "text-[#d5e6d9]" : "text-primary")}>
            {info.status === "live" ? translate("Class is live now") : translate("Starts {{when}}", { when: relativeUntil(info.startsAt, now) })}
          </p>
        ) : null}
      </div>
    );
  }

  const label =
    info.status === "cancelled" ? "Cancelled" : info.status === "ended" ? "Class ended" : opensLabel(info, now);
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <button
        type="button"
        disabled
        aria-describedby={`join-${lesson.id}-why`}
        className={cn(
          buttonVariants({ variant: "secondary", size }),
          "gap-2.5 disabled:opacity-100",
          tone === "inverse" ? "border-white/25 bg-white/10 text-white/85" : "bg-muted/60 text-muted-foreground",
          size === "lg" && "rounded-[14px]",
        )}
      >
        <Video aria-hidden="true" />{" "}{translate("Join class")}
      </button>
      {showStatus ? (
        <p id={`join-${lesson.id}-why`} className={cn("text-[13.5px]", tone === "inverse" ? "text-[#d5e6d9]" : "text-muted-foreground")}>
          {label}
        </p>
      ) : (
        <span id={`join-${lesson.id}-why`} className="sr-only">
          {label}
        </span>
      )}
    </div>
  );
}
