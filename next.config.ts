import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  async headers() {
    // Protected areas must not be cached by shared caches (spec 18).
    const privateHeaders = [{ key: "Cache-Control", value: "private, no-store" }];
    return [
      { source: "/learn/:path*", headers: privateHeaders },
      { source: "/teach/:path*", headers: privateHeaders },
      { source: "/family/:path*", headers: privateHeaders },
    ];
  },
};

export default nextConfig;
