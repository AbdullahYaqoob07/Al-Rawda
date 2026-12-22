import {
  LIST_LIMIT,
  MAX_FILE_BYTES,
  MAX_UPLOAD_BODY,
  UPLOADS_PER_WINDOW,
  UPLOAD_WINDOW_MS,
  audioType,
  describe,
  detectType,
  objectKey,
  ownerUsage,
  quota,
  sanitizeName,
  userPrefix,
} from "@/server/files";
import { apiError, json, newRequestId } from "@/server/http";
import { countRequest } from "@/server/limits";
import { requireSignedInAdult } from "@/server/require-session";

/** Lists the signed-in adult's own files, newest first (up to LIST_LIMIT, which covers a full quota). */
export async function GET(request: Request) {
  const requestId = newRequestId();
  const guard = await requireSignedInAdult(request, requestId, { mutation: false });
  if (!guard.ok) return guard.response;
  const prefix = userPrefix(guard.userId);
  const listed = await guard.bucket.list({ prefix, limit: LIST_LIMIT, include: ["httpMetadata", "customMetadata"] });
  const files = listed.objects
    .map((o) => describe(o, o.key.slice(prefix.length)))
    .sort((a, b) => b.uploadedAt.localeCompare(a.uploadedAt));
  return json(files, { requestId });
}

/** Uploads one file (multipart field `file`, up to 10 MiB, chat file types). Returns its descriptor. */
export async function POST(request: Request) {
  const requestId = newRequestId();
  const guard = await requireSignedInAdult(request, requestId, { mutation: true, learner: true });
  if (!guard.ok) return guard.response;

  const declared = Number(request.headers.get("content-length") ?? "NaN");
  if (!Number.isFinite(declared)) {
    return apiError(411, "invalid", "length_required", "Send the file with a Content-Length header.", { requestId });
  }
  if (declared > MAX_UPLOAD_BODY) {
    return apiError(413, "invalid", "file_too_large", "Choose a file up to 10 MB.", { field: "file", requestId });
  }
  if (!request.headers.get("content-type")?.startsWith("multipart/form-data")) {
    return apiError(415, "invalid", "unsupported_type", "Upload the file as multipart form data.", { requestId });
  }

  // Every upload attempt counts, before the body is read.
  const rate = await countRequest(guard.db, `upload:${guard.userId}`, UPLOAD_WINDOW_MS, UPLOADS_PER_WINDOW);
  if (!rate.allowed) {
    return apiError(429, "rate_limited", "upload_rate_limited", "You’ve uploaded a lot of files recently. Wait a few minutes, then try again.", {
      retryable: true,
      requestId,
      headers: { "Retry-After": String(rate.retryAfterSeconds) },
    });
  }

  let file: FormDataEntryValue | null;
  try {
    file = (await request.formData()).get("file");
  } catch {
    return apiError(400, "invalid", "malformed_body", "We couldn’t read that upload. Try again.", { requestId });
  }
  if (!(file instanceof File)) return apiError(422, "invalid", "file_missing", "Choose a file to upload.", { field: "file", requestId });
  if (file.size === 0) return apiError(422, "invalid", "file_empty", "That file is empty.", { field: "file", requestId });
  if (file.size > MAX_FILE_BYTES) return apiError(413, "invalid", "file_too_large", "Choose a file up to 10 MB.", { field: "file", requestId });

  const name = sanitizeName(file.name);
  const bytes = new Uint8Array(await file.arrayBuffer());
  // A student can only upload a reading; adults can only upload chat files.
  const mediaType = guard.learner ? audioType(name, bytes) : detectType(name, bytes);
  if (!mediaType) {
    return apiError(415, "invalid", "unsupported_type", guard.learner ? "Use an MP3, M4A, WAV, WebM or OGG recording." : "Upload an image, PDF, text, Word, PowerPoint or Excel file.", { field: "file", requestId });
  }

  const max = quota(guard.user.role);
  const usage = await ownerUsage(guard.bucket, userPrefix(guard.userId));
  if (!usage.complete || usage.files >= max.files || usage.bytes + bytes.byteLength > max.bytes) {
    return apiError(
      409,
      "conflict",
      "storage_quota_exceeded",
      `Your files are at the limit (${max.files} files or ${max.bytes / (1024 * 1024)} MB). Delete files you no longer need, then try again.`,
      { field: "file", requestId },
    );
  }

  const id = crypto.randomUUID();
  const sha256 = await crypto.subtle.digest("SHA-256", bytes);
  const uploadedAt = new Date().toISOString();
  const stored = await guard.bucket.put(objectKey(guard.userId, id), bytes, {
    sha256, // R2 rejects the write if the bytes it received don't match
    httpMetadata: { contentType: mediaType },
    customMetadata: { owner: guard.userId, name, uploadedAt },
  });
  return json(describe(stored, id), { status: 201, requestId, headers: { Location: `/api/v1/files/${id}` } });
}
