import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  // The local database is loaded by Node itself, never bundled. GATE: IDEA-WP-22-19
  serverExternalPackages: ["@electric-sql/pglite"],
  partialPrefetching: true,
  // Lets a phone on the same Wi-Fi (or an ngrok tunnel) open the dev server.
  allowedDevOrigins: [
    "192.168.*.*",
    "10.*.*.*",
    "172.*.*.*",
    "*.ngrok-free.app",
    "*.ngrok.app",
  ],
  // The service worker must never be cached, or phones keep an old one. GATE: IDEA-WP-22-4
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        ],
      },
      {
        source: "/sw.js",
        headers: [
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Content-Security-Policy", value: "default-src 'self'; script-src 'self'" },
        ],
      },
    ];
  },
  // Without a session cookie "/" is the landing page; with one it is the seller's shop, which
  // checks the session itself. The name is SESSION_COOKIE. GATE: IDEA-WP-22-7
  async rewrites() {
    return {
      beforeFiles: [
        { source: "/", missing: [{ type: "cookie", key: "katalog_session" }], destination: "/about" },
      ],
      afterFiles: [],
      fallback: [],
    };
  },
  experimental: {
    // Navigations and server actions wait and retry when the phone loses signal.
    useOffline: true,
    serverActions: {
      // Vercel takes 4.5 MB a request at most. Photos are shrunk in the browser first, and the
      // product form stops at MAX_UPLOAD_BYTES (lib/shrink-image.ts). GATE: IDEA-WP-22-19
      bodySizeLimit: "4.5mb",
    },
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
