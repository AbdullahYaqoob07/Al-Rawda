import type { NextConfig } from "next";
import { PHASE_DEVELOPMENT_SERVER } from "next/constants";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  async headers() {
    // Protected areas must not be cached by shared caches (spec 18).
    const privateHeaders = [{ key: "Cache-Control", value: "private, no-store" }];
    return [
      { source: "/learn/:path*", headers: privateHeaders },
      { source: "/teach/:path*", headers: privateHeaders },
      { source: "/family/:path*", headers: privateHeaders },
      // The sign-in landing page: server links carry the one-time token in the URL fragment (never sent to
      // the server); demo fixture links still use ?token=. Either way, keep the page out of caches and referrers.
      { source: "/sign-in/verify", headers: [...privateHeaders, { key: "Referrer-Policy", value: "no-referrer" }] },
    ];
  },
};

export default async function config(phase: string): Promise<NextConfig> {
  // `npm run dev:cf` sets CLOUDFLARE_DEV=1 so `next dev` gets local D1/R2 bindings through Wrangler.
  // This never runs for `next build` or `next start`, so a plain Node host (Vercel, `npm start`)
  // never receives simulated bindings.
  if (phase === PHASE_DEVELOPMENT_SERVER && process.env.CLOUDFLARE_DEV === "1") {
    const { initOpenNextCloudflareForDev } = await import("@opennextjs/cloudflare");
    await initOpenNextCloudflareForDev();
  }
  return nextConfig;
}
