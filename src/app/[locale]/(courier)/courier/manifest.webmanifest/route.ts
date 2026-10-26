import type { MetadataRoute } from "next";
import { isLocale, localeDir, locales } from "@/i18n/config";
import { loadDictionary } from "@/i18n/dictionaries";

export function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}

/**
 * Web app manifest for the courier section only: installing it opens straight on the
 * courier screen, and its scope keeps the rest of the site in the browser.
 */
export async function GET(_request: Request, ctx: RouteContext<"/[locale]/courier/manifest.webmanifest">) {
  const { locale } = await ctx.params;
  if (!isLocale(locale)) return new Response(null, { status: 404 });
  const t = (await loadDictionary(locale)).courier;
  const base = `/${locale}/courier`;

  const manifest: MetadataRoute.Manifest = {
    id: base,
    name: t.appName,
    short_name: t.appShortName,
    description: t.appDescription,
    lang: locale,
    dir: localeDir[locale],
    start_url: base,
    scope: base,
    display: "standalone",
    orientation: "portrait",
    background_color: "#150B33",
    theme_color: "#150B33",
    categories: ["business", "food", "navigation"],
    icons: [
      { src: "/courier/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/courier/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/courier/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
      { src: "/courier/icon.svg", sizes: "any", type: "image/svg+xml" },
    ],
  };
  return new Response(JSON.stringify(manifest), {
    headers: { "Content-Type": "application/manifest+json" },
  });
}
