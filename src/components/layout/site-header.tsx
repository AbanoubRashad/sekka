import { Suspense } from "react";
import Link from "next/link";
import { getDictionary, getLocale } from "@/i18n/dictionaries";
import { Button } from "@/components/ui/button";
import { HeaderCartLink } from "@/components/cart/header-cart-link";
import { HeaderAccount, SignInButton } from "@/components/layout/header-account";

export async function SiteHeader() {
  const [dict, locale] = await Promise.all([getDictionary(), getLocale()]);
  const otherLocale = locale === "ar" ? "en" : "ar";
  return (
    <header className="bg-violet text-butter">
      <div className="mx-auto flex max-w-[1240px] flex-wrap items-center gap-x-8 gap-y-3 px-6 py-4">
        <Link href={`/${locale}`} className="text-3xl leading-none font-extrabold text-mint">
          {dict.brand.name}
        </Link>
        <nav aria-label={dict.nav.main} className="flex flex-wrap gap-6 text-base">
          <a href={`/${locale}#restaurants`}>{dict.nav.restaurants}</a>
          <a href={`/${locale}#areas`}>{dict.nav.areas}</a>
          <a href={`/${locale}#how`}>{dict.nav.how}</a>
          <a href={`/${locale}#partners`}>{dict.nav.joinRestaurant}</a>
          <Link href={`/${locale}/demo`} className="rounded-full bg-pink px-3 text-white">
            {dict.nav.demo}
          </Link>
        </nav>
        <div className="ms-auto flex items-center gap-2">
          <HeaderCartLink locale={locale} label={dict.cart.open} />
          <Button
            asChild
            variant="ghost"
            size="sm"
            className="border border-courier-line text-butter hover:bg-white/10"
          >
            <Link href={`/${otherLocale}`} hrefLang={otherLocale} lang={otherLocale}>
              {dict.nav.language}
            </Link>
          </Button>
          <Suspense fallback={<SignInButton locale={locale} label={dict.auth.signIn} />}>
            <HeaderAccount locale={locale} t={dict.auth} />
          </Suspense>
        </div>
      </div>
    </header>
  );
}
