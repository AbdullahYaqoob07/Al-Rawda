import { SignJWT } from "jose";
import { createPrivateKey } from "node:crypto";

type Config = Partial<Record<
  "MUX_TOKEN_ID" | "MUX_TOKEN_SECRET" | "MUX_UPLOAD_TOKEN_ID" | "MUX_UPLOAD_TOKEN_SECRET" |
  "MUX_SIGNING_KEY_ID" | "MUX_SIGNING_PRIVATE_KEY", string
>>;
type Upload = { id: string; status: string; url?: string; asset_id?: string };
type Asset = { id: string; status: string; playback_ids?: { id: string; policy: string }[] };

export function mux(env: Config) {
  const { MUX_TOKEN_ID: id, MUX_TOKEN_SECRET: secret, MUX_SIGNING_KEY_ID: kid, MUX_SIGNING_PRIVATE_KEY: pem } = env;
  if (!id || !secret || !kid || !pem) return null;
  const { MUX_UPLOAD_TOKEN_ID: uploadId, MUX_UPLOAD_TOKEN_SECRET: uploadSecret } = env;
  if (Boolean(uploadId) !== Boolean(uploadSecret)) return null;
  const assetAuth = "Basic " + btoa(id + ":" + secret);
  const uploadAuth = uploadId && uploadSecret ? "Basic " + btoa(uploadId + ":" + uploadSecret) : assetAuth;
  const key = createPrivateKey(Buffer.from(pem, "base64"));
  async function call<T>(method: string, path: string, body?: unknown) {
    const response = await fetch("https://api.mux.com/video/v1/" + path, {
      method,
      headers: { Authorization: path.startsWith("uploads") ? uploadAuth : assetAuth, "Content-Type": "application/json" },
      body: JSON.stringify(body),
      cache: "no-store",
      signal: AbortSignal.timeout(15000),
    });
    if (!response.ok) throw new Error("Mux request failed");
    if (method === "DELETE" || method === "PUT") return;
    return ((await response.json()) as { data: T }).data;
  }
  // Legacy rows already contain an asset ID. Direct uploads get one asynchronously.
  const uploadPath = (ref: string) => "uploads/" + encodeURIComponent(ref.slice("upload:".length));
  return {
    async createUpload(origin: string) {
      const upload = await call<Upload>("POST", "uploads", {
        cors_origin: origin,
        timeout: 3600,
        new_asset_settings: { playback_policies: ["signed"], video_quality: "basic" },
      });
      if (!upload?.id || !upload.url?.startsWith("https://")) throw new Error("Missing Mux upload");
      return { ref: "upload:" + upload.id, url: upload.url };
    },
    async remove(ref: string) {
      if (ref.startsWith("upload:")) {
        const path = uploadPath(ref);
        const upload = await call<Upload>("GET", path);
        if (upload?.status === "waiting") return call("PUT", path + "/cancel");
        if (!upload?.asset_id) return;
        ref = upload.asset_id;
      }
      await call("DELETE", "assets/" + encodeURIComponent(ref));
    },
    async playback(ref: string) {
      if (ref.startsWith("upload:")) {
        const upload = await call<Upload>("GET", uploadPath(ref));
        if (upload?.status === "waiting") return { status: "preparing" };
        if (!upload?.asset_id) return { status: "failed" };
        ref = upload.asset_id;
      }
      const asset = await call<Asset>("GET", "assets/" + encodeURIComponent(ref));
      if (asset?.status === "preparing") return { status: "preparing" };
      const playback = asset?.playback_ids?.find((p) => p.policy === "signed");
      if (asset?.status !== "ready" || !playback) return { status: "failed" };
      const sign = (audience: string) => new SignJWT({})
        .setProtectedHeader({ alg: "RS256", kid })
        .setAudience(audience)
        .setSubject(playback.id)
        .setExpirationTime("2h")
        .sign(key);
      const [video, thumbnail, storyboard] = await Promise.all([sign("v"), sign("t"), sign("s")]);
      return { status: "ready", playbackId: playback.id, tokens: { playback: video, thumbnail, storyboard } };
    },
  };
}
