import { SignJWT, jwtVerify } from "jose";
import { createPrivateKey } from "node:crypto";

type Config = Partial<Record<"MUX_TOKEN_ID" | "MUX_TOKEN_SECRET" | "MUX_SIGNING_KEY_ID" | "MUX_SIGNING_PRIVATE_KEY", string>>;
type Asset = { id: string; status: string; playback_ids?: { id: string; policy: string }[] };

export function mux(env: Config) {
  const { MUX_TOKEN_ID: id, MUX_TOKEN_SECRET: secret, MUX_SIGNING_KEY_ID: kid, MUX_SIGNING_PRIVATE_KEY: pem } = env;
  if (!id || !secret || !kid || !pem) return null;
  const key = createPrivateKey(Buffer.from(pem, "base64"));
  async function call(method: string, path = "", body?: unknown) {
    const response = await fetch("https://api.mux.com/video/v1/assets" + path, {
      method,
      headers: { Authorization: "Basic " + btoa(id + ":" + secret), "Content-Type": "application/json" },
      body: JSON.stringify(body),
      cache: "no-store",
      signal: AbortSignal.timeout(15000),
    });
    if (!response.ok) throw new Error("Mux request failed");
    if (method !== "DELETE") return ((await response.json()) as { data: Asset }).data;
  }
  return {
    async create(url: string) {
      const asset = await call("POST", "", { inputs: [{ url }], playback_policies: ["signed"], video_quality: "basic" });
      if (!asset?.id) throw new Error("Missing Mux asset");
      return asset.id;
    },
    remove: (id: string) => call("DELETE", "/" + encodeURIComponent(id)),
    async playback(id: string) {
      const asset = await call("GET", "/" + encodeURIComponent(id));
      if (asset?.status === "preparing") return { status: "preparing" };
      const playback = asset?.playback_ids?.find((p) => p.policy === "signed");
      if (asset?.status !== "ready" || !playback) return { status: "failed" };
      const token = await new SignJWT({})
        .setProtectedHeader({ alg: "RS256", kid })
        .setAudience("v")
        .setSubject(playback.id)
        .setExpirationTime("2h")
        .sign(key);
      return { status: "ready", url: `https://stream.mux.com/${playback.id}.m3u8?token=${token}` };
    },
  };
}

export async function sourceUrl(origin: string, secret: string, id: string) {
  const token = await new SignJWT({})
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(id)
    .setAudience("mux-import")
    .setExpirationTime("1h")
    .sign(new TextEncoder().encode(secret));
  return origin + "/api/v1/materials/source?token=" + token;
}
export async function sourceId(token: string, secret: string) {
  const { payload } = await jwtVerify(token, new TextEncoder().encode(secret), { algorithms: ["HS256"], audience: "mux-import" });
  return payload.sub;
}
