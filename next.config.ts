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
      const immutable = [
        {
          key: "Cache-Control",
          value: "public, max-age=31536000, immutable",
        },
      ];
      return [
        { source: "/models/:path*", headers: immutable },
        { source: "/draco/:path*", headers: immutable },
        { source: "/sounds/:path*", headers: immutable },
        { source: "/images/:path*", headers: immutable },
        { source: "/svgs/:path*", headers: immutable },
      ];
    },
  };
}
