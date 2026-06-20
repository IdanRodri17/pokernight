import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Emit a self-contained server bundle (.next/standalone) for a small
  // production Docker image. Only affects `next build`, not `next dev`.
  output: "standalone",
};

export default nextConfig;
