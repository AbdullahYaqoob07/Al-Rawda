"use client";

import * as React from "react";
import { ApiError } from "./api-error";
import { knownAuthMode } from "./auth-client";
import type { Asset } from "./types";

/**
 * File storage. App state keeps only the Asset metadata. On the live site the bytes go to private R2
 * storage through /api/v1/files; on a demo host they go to IndexedDB in this browser.
 */
const DB_NAME = "alrawda-files";
const STORE = "blobs";

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function tx<T>(mode: IDBTransactionMode, run: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const t = db.transaction(STORE, mode);
    const req = run(t.objectStore(STORE));
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
    t.oncomplete = () => db.close();
  });
}

export const putBlob = (id: string, blob: Blob) => tx("readwrite", (s) => s.put(blob, id));
export const getBlob = (id: string) => tx<Blob | undefined>("readonly", (s) => s.get(id) as IDBRequest<Blob | undefined>);
export async function deleteBlob(id: string) {
  if (knownAuthMode() === "demo") await tx("readwrite", (s) => s.delete(id));
  else await fetch("/api/v1/files/" + id, { method: "DELETE" });
}

/** Uploads to the private files API, which checks the type and size again. */
async function upload(file: File): Promise<Asset> {
  const body = new FormData();
  body.append("file", file);
  const res = await fetch("/api/v1/files", { method: "POST", body }).catch(() => {
    throw new ApiError("offline", "You’re offline. Nothing was sent. Try again when you’re connected.");
  });
  const { data, error } = (await res.json()) as { data?: Asset; error?: { message: string } };
  if (!res.ok || !data) throw new ApiError("invalid", error?.message ?? "The file didn’t upload. Try again.", "files");
  return { ...data, uploadedBy: "", seedUrl: "/api/v1/files/" + data.id };
}
export const clearBlobs = () => tx("readwrite", (s) => s.clear());

/* ---------------- Validation ---------------- */

export const MB = 1024 * 1024;

export interface FilePolicy {
  maxBytes: number;
  maxFiles: number;
  /** Matched against MIME type first, then extension. */
  types: { label: string; mime: RegExp; ext: RegExp }[];
}

const IMAGES = { label: "images (PNG, JPG, WebP, HEIC)", mime: /^image\/(png|jpe?g|webp|gif|heic|heif)$/, ext: /\.(png|jpe?g|webp|gif|heic|heif)$/i };
const PDF = { label: "PDF", mime: /^application\/pdf$/, ext: /\.pdf$/i };
const OFFICE = {
  label: "Word, PowerPoint or Excel",
  mime: /officedocument|msword|ms-powerpoint|ms-excel|opendocument/,
  ext: /\.(docx?|pptx?|xlsx?|odt|odp|ods)$/i,
};
const AUDIO = { label: "audio (MP3, M4A, WAV)", mime: /^audio\//, ext: /\.(mp3|m4a|wav|ogg|aac)$/i };
const VIDEO = { label: "video (MP4)", mime: /^video\/(mp4|quicktime|webm)$/, ext: /\.(mp4|mov|webm)$/i };
const TEXT = { label: "text", mime: /^text\/plain$/, ext: /\.txt$/i };

/** Chat: payment screenshots, bank receipts and documents. */
export const CHAT_FILES: FilePolicy = { maxBytes: 10 * MB, maxFiles: 6, types: [IMAGES, PDF, OFFICE, TEXT] };
/** Class materials: worksheets, slides, audio and short videos. */
export const MATERIAL_FILES: FilePolicy = { maxBytes: 25 * MB, maxFiles: 10, types: [PDF, IMAGES, OFFICE, AUDIO, VIDEO, TEXT] };

export function acceptAttr(p: FilePolicy) {
  return ".png,.jpg,.jpeg,.webp,.gif,.heic,.heif,.pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.odt,.odp,.ods,.txt" + (p.types.includes(AUDIO) ? ",.mp3,.m4a,.wav,.ogg,.aac,.mp4,.mov,.webm" : "");
}

/** Returns an error message for the first file that breaks the policy, or null. */
export function checkFiles(files: File[], existing: number, p: FilePolicy, translate: (key: string, values?: Record<string, unknown>) => string): string | null {
  if (existing + files.length > p.maxFiles) return translate("You can attach up to {{number}} files at once.", { number: p.maxFiles });
  for (const f of files) {
    if (f.size === 0) return translate("“{{name}}” is empty.", { name: f.name });
    if (f.size > p.maxBytes) return translate("“{{name}}” is {{size}}. Files can be up to {{limit}}.", { name: f.name, size: formatBytes(f.size), limit: formatBytes(p.maxBytes) });
    if (!p.types.some((t) => t.mime.test(f.type) || t.ext.test(f.name))) {
      return translate("“{{name}}” isn’t a supported file. Use {{types}}.", { name: f.name, types: p.types.map((t) => translate(t.label)).join(translate(", ")) });
    }
  }
  return null;
}

export function formatBytes(n: number) {
  if (n < 1024) return `${n} B`;
  if (n < MB) return `${Math.round(n / 1024)} KB`;
  return `${(n / MB).toFixed(n < 10 * MB ? 1 : 0)} MB`;
}

export function isImage(a: Pick<Asset, "mediaType" | "name">) {
  return /^image\//.test(a.mediaType) || /\.(png|jpe?g|webp|gif|svg)$/i.test(a.name);
}

export function fileKind(a: Pick<Asset, "mediaType" | "name">): "image" | "pdf" | "doc" | "slides" | "sheet" | "audio" | "video" | "file" {
  if (isImage(a)) return "image";
  if (/pdf/.test(a.mediaType) || /\.pdf$/i.test(a.name)) return "pdf";
  if (/\.(pptx?|odp)$/i.test(a.name)) return "slides";
  if (/\.(xlsx?|ods)$/i.test(a.name)) return "sheet";
  if (/\.(docx?|odt|txt)$/i.test(a.name)) return "doc";
  if (/^audio\//.test(a.mediaType)) return "audio";
  if (/^video\//.test(a.mediaType)) return "video";
  return "file";
}

/** An object URL for an asset (or its sample URL). Revoked on unmount. */
export function useAssetUrl(asset: Asset | undefined): { url: string | null; missing: boolean } {
  const [state, setState] = React.useState<{ id?: string; url: string | null; missing: boolean }>({ url: null, missing: false });
  React.useEffect(() => {
    if (!asset) return;
    if (asset.seedUrl || asset.remote) return;
    let url: string | null = null;
    let live = true;
    getBlob(asset.id)
      .then((b) => {
        if (!live) return;
        if (!b) return setState({ id: asset.id, url: null, missing: true });
        url = URL.createObjectURL(b);
        setState({ id: asset.id, url, missing: false });
      })
      .catch(() => live && setState({ id: asset.id, url: null, missing: true }));
    return () => {
      live = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [asset]);
  if (!asset) return { url: null, missing: false };
  if (asset.remote) return {url:"/api/v1/materials/files?id="+asset.id,missing:false};
  if (asset.seedUrl) return { url: asset.seedUrl, missing: false };
  return state.id === asset.id ? { url: state.url, missing: state.missing } : { url: null, missing: false };
}

/** Saves picked files and returns their Asset records. Cleans up on failure. */
export async function storeFiles(files: File[], uploadedBy: string, rid: () => string): Promise<Asset[]> {
  const assets: Asset[] = [];
  try {
    for (const f of files) {
      if (knownAuthMode() !== "demo") {
        assets.push(await upload(f));
        continue;
      }
      const id = rid();
      await putBlob(id, f);
      assets.push({ id, name: f.name, mediaType: f.type || "application/octet-stream", byteCount: f.size, uploadedBy, uploadedAt: new Date().toISOString() });
    }
    return assets;
  } catch (e) {
    await Promise.all(assets.map((a) => deleteBlob(a.id).catch(() => undefined)));
    throw e;
  }
}
