import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["better-sqlite3"],
  experimental: { serverActions: { bodySizeLimit: "40mb" } },
  outputFileTracingIncludes: { "/**": ["./src/lib/schema.sql"] },
};
export default nextConfig;
