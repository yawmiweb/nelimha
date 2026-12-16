import { BRAND } from "@/brand/config";

/** الـ manifest بيتولد من إعدادات الهوية، فأيقونات التطبيق بتتبدّل من مكان واحد. */
export function GET() {
  return Response.json({
    name: BRAND.nameAr,
    short_name: BRAND.nameAr,
    description: BRAND.tagline,
    start_url: BRAND.pwa.startUrl,
    display: "standalone",
    background_color: BRAND.pwa.background,
    theme_color: BRAND.pwa.theme,
    lang: BRAND.pwa.lang,
    dir: BRAND.pwa.dir,
    icons: [
      { src: BRAND.assets.icon, sizes: "any", type: "image/svg+xml", purpose: "any" },
    ],
  });
}
