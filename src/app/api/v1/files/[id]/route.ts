import { attachedTo, contentDisposition, isFileId, objectKey } from "@/server/files";
import { apiError, newRequestId, noContent } from "@/server/http";
import { requireSignedInAdult } from "@/server/require-session";

const notFound = (requestId: string) =>
  apiError(404, "not_found", "not_found", "This file isn’t available.", { requestId });

/** Streams a file to its owner, or to the other side of the message or attempt it is attached to. */
export async function GET(request: Request, ctx: { params: Promise<{ id: string }> }) {
  const requestId = newRequestId();
  const guard = await requireSignedInAdult(request, requestId, { mutation: false, learner: true });
  if (!guard.ok) return guard.response;
  const { id } = await ctx.params;
  if (!isFileId(id)) return notFound(requestId);

  let owner = guard.learner ? null : guard.userId;
  const attached = await attachedTo(guard.db, id);
  if (attached) {
    const teacher = guard.user.role === "teacher";
    if (!teacher && attached.family !== guard.userId) return notFound(requestId);
    // A student hears their own readings and never sees the parent's messages.
    if (guard.learner && attached.record.learnerId !== guard.learner) return notFound(requestId);
    if (attached.record.author !== "teacher") owner = attached.family;
    else if (!teacher) owner = await guard.db.prepare("SELECT id FROM user WHERE role='teacher'").first<string>("id");
  }
  if (!owner) return notFound(requestId);
  const range = request.headers.get("range");
  const obj = await guard.bucket.get(objectKey(owner, id), range ? { range: request.headers } : undefined);
  if (!obj) return notFound(requestId);
  // Audio players ask for parts of a file.
  const part = range && obj.range && "offset" in obj.range ? { from: obj.range.offset ?? 0, length: obj.range.length ?? obj.size } : null;
  return new Response(obj.body, {
    status: part ? 206 : 200,
    headers: {
      "Accept-Ranges": "bytes",
      ...(part ? { "Content-Range": `bytes ${part.from}-${part.from + part.length - 1}/${obj.size}` } : {}),
      "Content-Type": obj.httpMetadata?.contentType ?? "application/octet-stream",
      "Content-Length": String(part ? part.length : obj.size),
      "Content-Disposition": contentDisposition(obj.customMetadata?.name ?? "file"),
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; sandbox",
      "Cross-Origin-Resource-Policy": "same-origin",
      "X-Request-Id": requestId,
    },
  });
}

/** Deletes one of the caller's own files, unless it has been sent. */
export async function DELETE(request: Request, ctx: { params: Promise<{ id: string }> }) {
  const requestId = newRequestId();
  const guard = await requireSignedInAdult(request, requestId, { mutation: true, learner: true });
  if (!guard.ok) return guard.response;
  const { id } = await ctx.params;
  if (!isFileId(id)) return notFound(requestId);

  const key = objectKey(guard.userId, id);
  const head = await guard.bucket.head(key);
  if (!head || head.customMetadata?.owner !== guard.userId) return notFound(requestId);
  const attached = await attachedTo(guard.db, id);
  if (attached && attached.type !== "drafts") return apiError(409, "conflict", "attached", "This file was already sent.", { requestId });
  await guard.bucket.delete(key);
  return noContent({ requestId });
}
