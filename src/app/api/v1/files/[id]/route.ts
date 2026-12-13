import { contentDisposition, isFileId, objectKey } from "@/server/files";
import { apiError, newRequestId, noContent } from "@/server/http";
import { requireSignedInAdult } from "@/server/require-session";

const notFound = (requestId: string) =>
  apiError(404, "not_found", "not_found", "This file isn’t available.", { requestId });

/**
 * Streams one of the caller's own files as a download. The object key is built from the session's user
 * ID, so another account's file ID resolves to nothing; the stored owner is checked as well.
 */
export async function GET(request: Request, ctx: { params: Promise<{ id: string }> }) {
  const requestId = newRequestId();
  const guard = await requireSignedInAdult(request, requestId, { mutation: false });
  if (!guard.ok) return guard.response;
  const { id } = await ctx.params;
  if (!isFileId(id)) return notFound(requestId);

  const obj = await guard.bucket.get(objectKey(guard.userId, id));
  if (!obj) return notFound(requestId);
  if (obj.customMetadata?.owner !== guard.userId) {
    await obj.body.cancel();
    return notFound(requestId);
  }
  return new Response(obj.body, {
    headers: {
      "Content-Type": obj.httpMetadata?.contentType ?? "application/octet-stream",
      "Content-Length": String(obj.size),
      "Content-Disposition": contentDisposition(obj.customMetadata?.name ?? "file"),
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; sandbox",
      "Cross-Origin-Resource-Policy": "same-origin",
      "X-Request-Id": requestId,
    },
  });
}

/** Deletes one of the caller's own files. */
export async function DELETE(request: Request, ctx: { params: Promise<{ id: string }> }) {
  const requestId = newRequestId();
  const guard = await requireSignedInAdult(request, requestId, { mutation: true });
  if (!guard.ok) return guard.response;
  const { id } = await ctx.params;
  if (!isFileId(id)) return notFound(requestId);

  const key = objectKey(guard.userId, id);
  const head = await guard.bucket.head(key);
  if (!head || head.customMetadata?.owner !== guard.userId) return notFound(requestId);
  await guard.bucket.delete(key);
  return noContent({ requestId });
}
