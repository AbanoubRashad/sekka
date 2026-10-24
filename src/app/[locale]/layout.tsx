import type { Metadata } from "next";
import { Baloo_Bhaijaan_2 } from "next/font/google";
import { locales, localeDir } from "@/i18n/config";
import { getDictionary, getLocale } from "@/i18n/dictionaries";
import "../globals.css";

const baloo = Baloo_Bhaijaan_2({
  variable: "--font-baloo",
  subsets: ["arabic", "latin"],
  weight: ["400", "500", "600", "700", "800"],
  display: "swap",
});

export async function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}

export async function generateMetadata(): Promise<Metadata> {
  const dict = await getDictionary();
  return {
    metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"),
    title: { default: `${dict.brand.name} · ${dict.brand.tagline}`, template: `%s · ${dict.brand.name}` },
    description: dict.home.subtitle,
  };
}

export default async function RootLayout({ children }: LayoutProps<"/[locale]">) {
  const locale = await getLocale();
  return (
    <html lang={locale} dir={localeDir[locale]} className={`${baloo.variable} h-full`}>
      <body className="min-h-full flex flex-col bg-paper text-violet">{children}</body>
    </html>
  );
}
