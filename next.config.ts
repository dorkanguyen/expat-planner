import type { NextConfig } from "next";

const isStatic = process.env.STATIC_EXPORT === "1";

const nextConfig: NextConfig = isStatic
  ? { output: "export", assetPrefix: ".", images: { unoptimized: true } }
  : { devIndicators: false };

export default nextConfig;
