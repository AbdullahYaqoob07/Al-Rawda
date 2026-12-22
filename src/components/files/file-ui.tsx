"use client";

import { MaterialVideo } from "./material-video";
import { useTranslation } from "react-i18next";
import * as React from "react";
import { Download, ExternalLink, File, FileAudio, FileImage, FileSpreadsheet, FileText, FileVideo, Presentation, UploadCloud, X } from "@/components/ui/icons";
import { buttonVariants } from "@/components/ui/button";
import { FieldError } from "@/components/ui/field";
import { acceptAttr, checkFiles, fileKind, formatBytes, useAssetUrl, type FilePolicy } from "@/lib/files";
import type { Asset } from "@/lib/types";
import { cn } from "@/lib/utils";

const KIND_ICON = {
  image: FileImage,
  pdf: FileText,
  doc: FileText,
  slides: Presentation,
  sheet: FileSpreadsheet,
  audio: FileAudio,
  video: FileVideo,
  file: File,
} as const;

const KIND_LABEL = { image: "Image", pdf: "PDF", doc: "Document", slides: "Slides", sheet: "Spreadsheet", audio: "Audio", video: "Video", file: "File" } as const;

type FileLike = Pick<Asset, "name" | "mediaType">;

export function FileKindIcon({ file, className }: { file: FileLike; className?: string }) {
  const Icon = KIND_ICON[fileKind(file)];
  return <Icon className={cn("size-5 shrink-0 text-russet", className)} aria-hidden="true" />;
}

export function fileMeta(file: FileLike & { byteCount: number }, translate: (key: string) => string) {
  return `${translate(KIND_LABEL[fileKind(file)])} · ${formatBytes(file.byteCount)}`;
}

/** A stored file: images show as a thumbnail, everything else as a row with Open or Download. */
export function AttachmentLink({ asset, className }: { asset: Asset; className?: string }) {
  const { t: translate } = useTranslation();
  const { url, missing } = useAssetUrl(asset);
  const kind = fileKind(asset);
  const opens = kind === "image" || kind === "pdf" || kind === "audio" || kind === "video";
  if (kind === "video" && url) return <MaterialVideo key={url} url={url} name={asset.name} remote={!!asset.remote} />;

  if (kind === "image") {
    return (
      <a
        href={url ?? undefined}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={translate("Open {{name}} ({{asset}}) in a new tab", { name: asset.name, asset: fileMeta(asset, translate) })}
        className={cn("lift group block w-fit max-w-full overflow-hidden rounded-[14px] border border-border bg-background", className)}
      >
        {url ? (
          // eslint-disable-next-line @next/next/no-img-element -- local object URL, not an optimizable asset
          <img src={url} alt="" className="block max-h-60 w-auto max-w-full object-contain transition-transform duration-[var(--dur-4)] group-hover:scale-[1.015]" />
        ) : (
          <span className="grid h-32 w-48 place-items-center px-3 text-center text-sm text-muted-foreground">{missing ? translate("This image is no longer available") : translate("Loading image…")}</span>
        )}
      </a>
    );
  }

  return (
    <div className={cn("flex min-w-0 items-center gap-3 rounded-[14px] border border-border bg-card px-3.5 py-2.5", className)}>
      <FileKindIcon file={asset} />
      <div className="min-w-0 flex-1">
        <p className="line-clamp-2 font-medium wrap-anywhere" title={asset.name}>
          {asset.name}
        </p>
        <p className="text-[13px] text-muted-foreground">{fileMeta(asset, translate)}</p>
      </div>
      {url ? (
        <a
          href={url}
          {...(opens ? { target: "_blank", rel: "noopener noreferrer" } : { download: asset.name })}
          className={cn(buttonVariants({ variant: "ghost", size: "sm" }), "shrink-0")}
        >
          {opens ? <ExternalLink aria-hidden="true" /> : <Download aria-hidden="true" />}
          {opens ? translate("Open", { context: "action" }) : translate("Download")}
          <span className="sr-only"> {asset.name}</span>
        </a>
      ) : missing ? (
        <span className="shrink-0 text-sm font-medium text-destructive">{translate("Unavailable")}</span>
      ) : null}
    </div>
  );
}

/** Drop zone and list for choosing files. Validates against the policy before anything is uploaded. */
export function FilePicker({
  id,
  policy,
  files,
  onFilesChange,
  kept = [],
  onKeptChange,
  error,
  onError,
  hint,
}: {
  id: string;
  policy: FilePolicy;
  files: File[];
  onFilesChange: (files: File[]) => void;
  kept?: Asset[];
  onKeptChange?: (assets: Asset[]) => void;
  error?: string | null;
  onError: (msg: string | null) => void;
  hint: string;
}) {
  const { t: translate } = useTranslation();
  const inputRef = React.useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = React.useState(false);

  function add(list: FileList | File[] | null) {
    const picked = Array.from(list ?? []);
    if (!picked.length) return;
    const problem = checkFiles(picked, files.length + kept.length, policy, translate);
    onError(problem);
    if (!problem) onFilesChange([...files, ...picked]);
  }

  return (
    <div className="flex flex-col gap-3">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          add(e.dataTransfer.files);
        }}
        data-drag={dragging || undefined}
        className="flex flex-col items-center gap-2 rounded-[16px] border-[1.5px] border-dashed border-input bg-background/70 px-5 py-6 text-center transition-colors duration-[var(--dur-2)] data-[drag]:border-primary data-[drag]:bg-accent/60"
      >
        <UploadCloud className="size-7 text-russet" aria-hidden="true" />
        <p className="text-[15px]">
          <button type="button" onClick={() => inputRef.current?.click()} className="font-semibold text-primary underline underline-offset-4">
            {translate("Choose files")}
          </button>{translate("or drag them here")}
        </p>
        <p id={`${id}-hint`} className="text-[13.5px] text-muted-foreground">
          {hint}
        </p>
        <input
          ref={inputRef}
          id={id}
          type="file"
          multiple
          accept={acceptAttr(policy)}
          className="sr-only"
          tabIndex={-1}
          aria-describedby={`${id}-hint`}
          onChange={(e) => {
            add(e.target.files);
            e.target.value = "";
          }}
        />
      </div>
      <FieldError role="alert">{error}</FieldError>
      {kept.length || files.length ? (
        <ul className="flex flex-col gap-2" aria-label={translate("Chosen files")}>
          {kept.map((a) => (
            <ChosenFile key={a.id} name={a.name} meta={fileMeta(a, translate)} file={a} onRemove={onKeptChange ? () => onKeptChange(kept.filter((k) => k.id !== a.id)) : undefined} />
          ))}
          {files.map((f, i) => (
            <ChosenFile
              key={`${f.name}-${f.size}-${i}`}
              name={f.name}
              meta={fileMeta({ name: f.name, mediaType: f.type, byteCount: f.size }, translate)}
              file={{ name: f.name, mediaType: f.type }}
              onRemove={() => onFilesChange(files.filter((_, j) => j !== i))}
            />
          ))}
        </ul>
      ) : null}
    </div>
  );
}

function ChosenFile({ name, meta, file, onRemove }: { name: string; meta: string; file: FileLike; onRemove?: () => void }) {
  const { t: translate } = useTranslation();
  return (
    <li className="pop-in flex min-w-0 items-center gap-3 rounded-[12px] border border-border bg-card px-3 py-2">
      <FileKindIcon file={file} />
      <span className="min-w-0 flex-1">
        <span className="line-clamp-2 font-medium wrap-anywhere">{name}</span>
        <span className="block text-[13px] text-muted-foreground">{meta}</span>
      </span>
      {onRemove ? (
        <button type="button" onClick={onRemove} className={cn(buttonVariants({ variant: "ghost", size: "icon" }), "size-9")} aria-label={translate("Remove {{name}}", { name })}>
          <X aria-hidden="true" />
        </button>
      ) : null}
    </li>
  );
}
