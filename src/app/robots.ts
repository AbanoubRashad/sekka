import type { MetadataRoute } from "next";
import { locales } from "@/i18n/config";

const site = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
const privatePaths = ["checkout", "orders", "sign-in", "partner", "courier", "admin", "ui"];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: locales.flatMap((l) => privatePaths.map((p) => `/${l}/${p}`)),
    },
    sitemap: `${site}/sitemap.xml`,
  };
}
