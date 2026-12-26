import type { NextConfig } from "next";
import { PHASE_DEVELOPMENT_SERVER } from "next/constants";

export default function config(phase: string): NextConfig {
  return {
    distDir: phase === PHASE_DEVELOPMENT_SERVER ? ".next-dev" : ".next",
    output: "standalone",
    compress: true,
    eslint: {
      ignoreDuringBuilds: true,
    },
    typescript: {
      ignoreBuildErrors: true,
    },
    async headers() {
      const isDev = phase === PHASE_DEVELOPMENT_SERVER;
      const immutable = [
        {
          key: "Cache-Control",
          value: "public, max-age=31536000, immutable",
        },
      ];
      const modelCache = isDev
        ? [{ key: "Cache-Control", value: "no-cache" }]
        : immutable;
      return [
        { source: "/models/:path*", headers: modelCache },
        { source: "/draco/:path*", headers: immutable },
        { source: "/sounds/:path*", headers: immutable },
        { source: "/images/:path*", headers: immutable },
        { source: "/svgs/:path*", headers: immutable },
      ];
    },
  };
}
