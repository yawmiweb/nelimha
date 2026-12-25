import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["better-sqlite3"],
  experimental: {
    // سقف جسم الطلب لازم يبقى أكبر من سقف الملف، وإلا Next بيرفض الرفع قبل ما الكود يشوفه.
    serverActions: { bodySizeLimit: "350mb" },
    middlewareClientMaxBodySize: "350mb",
    staleTimes: { dynamic: 30, static: 180 },
  },
  outputFileTracingIncludes: { "/**": ["./src/lib/schema.sql"] },
};
export default nextConfig;
