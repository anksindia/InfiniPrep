import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // @infiniprep/ui ships TypeScript source; types and config ship compiled output.
  transpilePackages: ["@infiniprep/ui"],
};

export default nextConfig;
