import type { MetadataRoute } from "next";
import { BRAND } from "@/brand/config";

// بيعمل /manifest.webmanifest من نفس ألوان الهوية في BRAND.pwa.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: BRAND.nameAr,
    short_name: BRAND.nameAr,
    description: BRAND.tagline,
    lang: BRAND.pwa.lang,
    dir: BRAND.pwa.dir,
    start_url: BRAND.pwa.startUrl,
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    theme_color: BRAND.pwa.theme,
    background_color: BRAND.pwa.background,
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
