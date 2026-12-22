"use client";

import { useTranslation } from "react-i18next";
import { useAssetUrl } from "@/lib/files";
import type { Attempt } from "@/lib/types";

/** A submitted reading: the audio when it was stored, otherwise what the student chose. */
export function RecordingPlayer({ recording }: { recording: NonNullable<Attempt["recording"]> }) {
  const { t: translate } = useTranslation();
  const { url } = useAssetUrl(recording.file);
  return (
    <div className="flex flex-col gap-2 text-[15px]">
      <p>{recording.source === "in_class" ? translate("Reading in class") : translate("Recording: {{name}}", { name: translate(recording.name) })}</p>
      {url ? <audio controls preload="metadata" src={url} aria-label={translate("Student’s reading")} className="w-full" /> : null}
    </div>
  );
}
