import type { NextConfig } from "next";

const api = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

const securityHeaders = {
  "Strict-Transport-Security": "max-age=31536000",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  // The camera photographs the table. Nothing else needs a device.
  "Permissions-Policy": "camera=(self), microphone=(), geolocation=()",
  "Content-Security-Policy": [
    "default-src 'self'",
    "script-src 'self' 'unsafe-inline'", // Next.js starts every page with inline scripts
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' blob: data:",
    // A path like "/backend" is the site itself; a full address is another one.
    `connect-src 'self' ${api.startsWith("/") ? "" : new URL(api).origin}`.trim(),
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join("; "),
};

const nextConfig: NextConfig = {
  // Next's badge would cover the first tab on a phone. Errors still show up without it.
  devIndicators: false,
  // Emit a self-contained server bundle (.next/standalone) for a small
  // production Docker image. Only affects `next build`, not `next dev`.
  output: "standalone",
  poweredByHeader: false,
  async headers() {
    if (process.env.NODE_ENV !== "production") return []; // `next dev` needs eval
    return [
      {
        source: "/:path*",
        headers: Object.entries(securityHeaders).map(([key, value]) => ({ key, value })),
      },
    ];
  },
};

export default nextConfig;
