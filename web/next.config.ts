import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Next's badge would cover the first tab on a phone. Errors still show up without it.
  devIndicators: false,
  // Emit a self-contained server bundle (.next/standalone) for a small
  // production Docker image. Only affects `next build`, not `next dev`.
  output: "standalone",
};

export default nextConfig;
