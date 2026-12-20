import { cloudflareEnv } from "@/server/platform";
import { sourceId } from "@/server/mux";

// Only Mux receives this short-lived, single-object capability. Support probes and partial downloads.
export async function GET(request: Request) {
  const env = cloudflareEnv();
  if (!env?.FILES || !env.BETTER_AUTH_SECRET) return new Response(null, { status: 503 });
  const id = await sourceId(new URL(request.url).searchParams.get("token") || "", env.BETTER_AUTH_SECRET).catch(() => null);
  if (!id) return new Response(null, { status: 403 });
  const key = "materials/" + id;
  const obj = await env.FILES.head(key);
  if (!obj?.httpMetadata?.contentType?.startsWith("video/")) return new Response(null, { status: 404 });
  const headers = new Headers({
    "Content-Type": obj.httpMetadata.contentType,
    "Cache-Control": "private, no-store",
    "Accept-Ranges": "bytes",
    "Content-Length": String(obj.size),
  });
  if (request.method === "HEAD") return new Response(null, { headers });
  const range = request.headers.get("range");
  let start = 0,
    end = obj.size - 1;
  if (range) {
    const match = /^bytes=(\d*)-(\d*)$/.exec(range);
    if (!match || (!match[1] && !match[2])) return new Response(null, { status: 416 });
    start = match[1] ? Number(match[1]) : Math.max(0, obj.size - Number(match[2]));
    if (match[1] && match[2]) end = Math.min(end, Number(match[2]));
    if (start > end) return new Response(null, { status: 416, headers: { "Content-Range": "bytes */" + obj.size } });
    headers.set("Content-Range", `bytes ${start}-${end}/${obj.size}`);
    headers.set("Content-Length", String(end - start + 1));
  }
  const file = await env.FILES.get(key, { range: { offset: start, length: end - start + 1 } });
  return file ? new Response(file.body, { headers, status: range ? 206 : 200 }) : new Response(null, { status: 404 });
}
export const HEAD = GET;
