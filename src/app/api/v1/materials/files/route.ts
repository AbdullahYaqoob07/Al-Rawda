import { access, discard, type Stored } from "@/server/materials";
import { apiError, json, noContent } from "@/server/http";
import { contentDisposition, materialType, sanitizeName } from "@/server/files";
import { countRequest, MAX_WINDOW_MS } from "@/server/limits";
import { z } from "zod";
import { mux } from "@/server/mux";
import type { Asset } from "@/lib/types";

const failed = () => apiError(503, "failed", "video", "Video processing is unavailable. Check the Mux settings and try again.");
const fileId = (req: Request) => new URL(req.url).searchParams.get("id");

export async function POST(request: Request) {
  const ctx = await access(request);
  if (ctx instanceof Response) return ctx;
  const { db, user, env } = ctx;
  const max = 25 * 1024 * 1024;
  const size = Number(request.headers.get("content-length"));
  if (!size || size > max + 65536) return apiError(413, "invalid", "size", "Choose a file up to 25 MB.");
  if (!(await countRequest(db, "material:" + user.id, MAX_WINDOW_MS, 50)).allowed)
    return apiError(429, "rate_limited", "upload", "Too many uploads. Try again later.");
  let bytes: Uint8Array | undefined;
  let name: string;
  let byteCount: number;
  let mediaType: string;
  if (request.headers.get("content-type")?.split(";")[0] === "application/json") {
    const parsed = z.object({
      name: z.string().min(1).max(255),
      byteCount: z.number().int().positive().max(max),
    }).safeParse(size <= 2048 ? await request.json().catch(() => null) : null);
    if (!parsed.success) return apiError(422, "invalid", "video", "Choose a video up to 25 MB.");
    name = sanitizeName(parsed.data.name);
    byteCount = parsed.data.byteCount;
    if (/\.mp4$/i.test(name)) mediaType = "video/mp4";
    else if (/\.mov$/i.test(name)) mediaType = "video/quicktime";
    else if (/\.webm$/i.test(name)) mediaType = "video/webm";
    else return apiError(415, "invalid", "video", "Choose an MP4, MOV or WebM video.");
  } else {
    const file = (await request.formData().catch(() => null))?.get("file");
    if (!(file instanceof File) || !file.size || file.size > max)
      return apiError(422, "invalid", "file", "Choose a non-empty file up to 25 MB.");
    name = sanitizeName(file.name);
    byteCount = file.size;
    bytes = new Uint8Array(await file.arrayBuffer());
    const detected = materialType(name, bytes);
    if (!detected || detected.startsWith("video/"))
      return apiError(415, "invalid", "format", "Unsupported file or incorrect file extension.");
    mediaType = detected;
  }
  const id = crypto.randomUUID();
  const asset: Asset = {
    id,
    name,
    mediaType,
    byteCount,
    uploadedAt: new Date().toISOString(),
    uploadedBy: user.name,
    remote: true,
  };
  let upload;
  try {
    if (bytes) {
      await env.FILES.put("materials/" + id, bytes, { httpMetadata: { contentType: mediaType } });
    } else {
      upload = await mux(env)?.createUpload(request.headers.get("origin")!);
      if (!upload) return failed();
    }
    await db
      .prepare("INSERT INTO material_files(id,owner,descriptor,mux_id) VALUES(?,?,?,?)")
      .bind(id, user.id, JSON.stringify(asset), upload?.ref ?? null)
      .run();
    return json(upload ? { asset, url: upload.url } : asset, { status: 201 });
  } catch {
    await discard(env, { id, descriptor: "", mux_id: upload?.ref ?? null }).catch(() => console.error("Material cleanup failed", id));
    return !bytes ? failed() : apiError(503, "failed", "upload", "File storage is unavailable.");
  }
}

export async function GET(request: Request) {
  const ctx = await access(request);
  if (ctx instanceof Response) return ctx;
  const { db, env, condition, identity } = ctx;
  const file = await db
    .prepare(`SELECT f.* FROM material_files f JOIN materials m ON m.id=f.material WHERE f.id=? AND ${condition}`)
    .bind(fileId(request), identity)
    .first<Stored>();
  if (!file) return new Response(null, { status: 404 });
  if (file.mux_id) {
    try {
      const result = await mux(env)?.playback(file.mux_id);
      return result ? json(result) : failed();
    } catch {
      return failed();
    }
  }
  const obj = await env.FILES.get("materials/" + file.id);
  if (!obj) return new Response(null, { status: 404 });
  const { name, mediaType } = JSON.parse(file.descriptor) as Asset;
  const disposition = contentDisposition(name);
  return new Response(obj.body, {
    headers: {
      "Content-Type": mediaType,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-store",
      "Content-Disposition": /^(image\/|audio\/|application\/pdf)/.test(mediaType)
        ? disposition.replace("attachment", "inline")
        : disposition,
    },
  });
}

export async function DELETE(request: Request) {
  const ctx = await access(request);
  if (ctx instanceof Response) return ctx;
  const file = await ctx.db
    .prepare("DELETE FROM material_files WHERE id=? AND owner=? AND material IS NULL RETURNING *")
    .bind(fileId(request), ctx.user.id)
    .first<Stored>();
  if (file) await discard(ctx.env, file);
  return noContent();
}
