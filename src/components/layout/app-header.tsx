import { Suspense, type ReactNode } from "react";
import Link from "next/link";
import { getDictionary, getLocale } from "@/i18n/dictionaries";
import { HeaderAccount, SignInButton } from "@/components/layout/header-account";
import { cn } from "@/lib/utils";

/**
 * Compact header for the work sections (partner, courier, admin): brand,
 * section name, language switch and account. `path` is the section path
 * without the locale, used for the language link.
 */
export async function AppHeader({
  title,
  path,
  dark = false,
  children,
}: {
  title: string;
  path: string;
  dark?: boolean;
  children?: ReactNode;
}) {
  const [dict, locale] = await Promise.all([getDictionary(), getLocale()]);
  const other = locale === "ar" ? "en" : "ar";
  return (
    <header className={cn("text-butter", dark ? "bg-courier" : "bg-violet")}>
      <div className="mx-auto flex max-w-[1400px] flex-wrap items-center gap-x-5 gap-y-2 px-4 py-3 md:px-6">
        <Link href={`/${locale}`} className="text-2xl leading-none font-extrabold text-mint">
          {dict.brand.name}
        </Link>
        <span className="rounded-full bg-white/10 px-3 py-1 text-sm font-bold">{title}</span>
        {children}
        <div className="ms-auto flex items-center gap-2">
          <Link
            href={`/${other}${path}`}
            hrefLang={other}
            lang={other}
            className="rounded-button border border-courier-line px-3 py-1.5 text-sm font-bold hover:bg-white/10"
          >
            {dict.nav.language}
          </Link>
          <Suspense fallback={<SignInButton locale={locale} label={dict.auth.signIn} />}>
            <HeaderAccount locale={locale} t={dict.auth} />
          </Suspense>
        </div>
      </div>
    </header>
  );
}
