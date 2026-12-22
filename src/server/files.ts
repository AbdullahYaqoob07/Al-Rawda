/**
 * Private file storage in R2 (backend spec §3, "Private upload and download protocol").
 *
 * Objects are stored under `users/<userId>/<fileId>`. Every route derives the key from the signed-in user,
 * so one account can never address another account's object. The other side of a conversation, or the
 * teacher marking a recording, reaches a file only through the message or attempt it is attached to.
 */

export const MAX_FILE_BYTES = 10 * 1024 * 1024;
/** Multipart framing overhead allowed on top of the file itself. */
const MULTIPART_SLACK = 64 * 1024;
export const MAX_UPLOAD_BODY = MAX_FILE_BYTES + MULTIPART_SLACK;

/**
 * Per-owner limits until the database tracks assets. The quota is checked against an R2 listing of the
 * owner's folder, so two uploads racing at the limit can both pass (it is not a reservation). The list
 * endpoint returns up to LIST_LIMIT files, which covers a full quota.
 */
export const MAX_FILES_PER_OWNER = 50;
export const MAX_BYTES_PER_OWNER = 100 * 1024 * 1024;
/** The teacher writes to every family, so they get more room. */
export const quota = (role: "family" | "teacher") =>
  role === "teacher" ? { files: 900, bytes: 10 * MAX_BYTES_PER_OWNER } : { files: MAX_FILES_PER_OWNER, bytes: MAX_BYTES_PER_OWNER };
/** 15 per 15 minutes: the window must fit the counter's retention in D1 (see src/server/limits.ts). */
export const UPLOADS_PER_WINDOW = 15;
export const UPLOAD_WINDOW_MS = 15 * 60 * 1000;
export const LIST_LIMIT = 100;

/** Current usage of an owner's folder; `complete` is false if R2 had more objects than one page holds. */
export async function ownerUsage(bucket: R2Bucket, prefix: string) {
  const listed = await bucket.list({ prefix, limit: 1000 });
  return {
    files: listed.objects.length,
    bytes: listed.objects.reduce((sum, o) => sum + o.size, 0),
    complete: !listed.truncated,
  };
}

const FILE_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

export interface FileDescriptor {
  id: string;
  name: string;
  mediaType: string;
  byteCount: number;
  uploadedAt: string;
}

const ascii = (bytes: Uint8Array, from: number, to: number) => String.fromCharCode(...bytes.subarray(from, to));
const startsWith = (bytes: Uint8Array, sig: number[]) => sig.every((b, i) => bytes[i] === b);
const ZIP = [0x50, 0x4b, 0x03, 0x04];

/** Chat upload types from the spec, each checked against the file's leading bytes. */
const TYPES: { mediaType: string; ext: RegExp; matches: (b: Uint8Array) => boolean }[] = [
  { mediaType: "image/png", ext: /\.png$/i, matches: (b) => startsWith(b, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]) },
  { mediaType: "image/jpeg", ext: /\.jpe?g$/i, matches: (b) => startsWith(b, [0xff, 0xd8, 0xff]) },
  { mediaType: "image/gif", ext: /\.gif$/i, matches: (b) => ["GIF87a", "GIF89a"].includes(ascii(b, 0, 6)) },
  { mediaType: "image/webp", ext: /\.webp$/i, matches: (b) => ascii(b, 0, 4) === "RIFF" && ascii(b, 8, 12) === "WEBP" },
  {
    mediaType: "image/heic",
    ext: /\.hei[cf]$/i,
    matches: (b) => ascii(b, 4, 8) === "ftyp" && ["heic", "heix", "hevc", "hevx", "heim", "heis", "mif1", "msf1"].includes(ascii(b, 8, 12)),
  },
  { mediaType: "application/pdf", ext: /\.pdf$/i, matches: (b) => ascii(b, 0, 5) === "%PDF-" },
  { mediaType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", ext: /\.docx$/i, matches: (b) => startsWith(b, ZIP) },
  { mediaType: "application/vnd.openxmlformats-officedocument.presentationml.presentation", ext: /\.pptx$/i, matches: (b) => startsWith(b, ZIP) },
  { mediaType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", ext: /\.xlsx$/i, matches: (b) => startsWith(b, ZIP) },
  { mediaType: "text/plain", ext: /\.txt$/i, matches: isPlainText },
];

function isPlainText(bytes: Uint8Array) {
  if (bytes.includes(0)) return false;
  try {
    new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    return true;
  } catch {
    return false;
  }
}

/** Keeps a readable display name without paths, control characters or quote tricks. */
export function sanitizeName(raw: string) {
  const base = raw.split(/[\\/]/).pop() ?? "";
  const cleaned = base.replace(/[\u0000-\u001f\u007f"<>|*?:]/g, "").replace(/\s+/g, " ").trim();
  if (!cleaned || cleaned === "." || cleaned === "..") return "file";
  if (cleaned.length <= 120) return cleaned;
  const dot = cleaned.lastIndexOf(".");
  const ext = dot > 0 && cleaned.length - dot <= 10 ? cleaned.slice(dot) : "";
  return cleaned.slice(0, 120 - ext.length) + ext;
}

/**
 * Identifies the stored type from the name's extension and the content's signature. The browser's
 * declared MIME type is ignored. Returns null when the two disagree or the type isn't allowed.
 */
export function detectType(name: string, bytes: Uint8Array): string | null {
  const candidates = TYPES.filter((t) => t.ext.test(name));
  const head = bytes.subarray(0, 8192);
  for (const t of candidates) if (t.matches(t.mediaType === "text/plain" ? bytes : head)) return t.mediaType;
  return null;
}

export const isFileId = (id: string) => FILE_ID.test(id);
export const objectKey = (userId: string, fileId: string) => `users/${userId}/${fileId}`;
export const userPrefix = (userId: string) => `users/${userId}/`;

export function describe(obj: R2Object, fileId: string): FileDescriptor {
  return {
    id: fileId,
    name: obj.customMetadata?.name ?? "file",
    mediaType: obj.httpMetadata?.contentType ?? "application/octet-stream",
    byteCount: obj.size,
    uploadedAt: obj.customMetadata?.uploadedAt ?? obj.uploaded.toISOString(),
  };
}

export function contentDisposition(name: string) {
  const fallback = name.replace(/[^\x20-\x7e]/g, "_").replace(/["\\]/g, "_");
  return `attachment; filename="${fallback}"; filename*=UTF-8''${encodeURIComponent(name)}`;
}

export function materialType(name:string,b:Uint8Array) {
  const type=detectType(name,b);
  if(type) return type;
  if(ascii(b,4,8)==="ftyp"){
    if(/\.mp4$/i.test(name)) return "video/mp4";
    if(/\.mov$/i.test(name)) return "video/quicktime";
    if(/\.m4a$/i.test(name)) return "audio/mp4";
  }
  if(/\.webm$/i.test(name)&&startsWith(b,[26,69,223,163])) return "video/webm";
  if(/\.wav$/i.test(name)&&ascii(b,0,4)==="RIFF"&&ascii(b,8,12)==="WAVE") return "audio/wav";
  if(/\.ogg$/i.test(name)&&ascii(b,0,4)==="OggS") return "audio/ogg";
  if(/\.(mp3|aac)$/i.test(name)&&(ascii(b,0,3)==="ID3"||(b[0]===255&&(b[1]&224)===224))) return /aac$/i.test(name)?"audio/aac":"audio/mpeg";
  if(/\.(doc|ppt|xls)$/i.test(name)&&startsWith(b,[208,207,17,224,161,177,26,225])) return "application/octet-stream";
  if(/\.(odt|odp|ods)$/i.test(name)&&startsWith(b,ZIP)) return "application/octet-stream";
  return null;
}

/** Reading recordings. Browsers record audio-only WebM and MP4. */
export function audioType(name: string, bytes: Uint8Array) {
  const type = materialType(name, bytes);
  if (type === "video/webm") return "audio/webm";
  if (type === "video/mp4") return "audio/mp4";
  return type?.startsWith("audio/") ? type : null;
}

/** The message or attempt a file is attached to, with the family it belongs to. */
export async function attachedTo(db: D1Database, id: string) {
  const row = await db
    .prepare("SELECT type,family,data FROM records WHERE type IN ('messages','attempts','drafts') AND instr(data,?) ORDER BY type LIMIT 1")
    .bind(`/api/v1/files/${id}"`)
    .first<{ type: string; family: string; data: string }>();
  return row ? { type: row.type, family: row.family, record: JSON.parse(row.data) as { author?: string; learnerId?: string } } : null;
}
