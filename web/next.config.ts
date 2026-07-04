import type { NextConfig } from "next";

// Backend base URL (server-side only). The browser always talks to the
// same-origin `/backend` path below, which Next.js proxies here — this
// keeps requests same-origin and avoids CORS during local development.
const API_BASE_URL = process.env.API_BASE_URL ?? "http://localhost:8080";

const nextConfig: NextConfig = {
  // Pin the workspace root to this app (avoids ambiguity from sibling lockfiles).
  turbopack: {
    root: __dirname,
  },
  async rewrites() {
    return [
      {
        source: "/backend/:path*",
        destination: `${API_BASE_URL}/:path*`,
      },
    ];
  },
};

export default nextConfig;
