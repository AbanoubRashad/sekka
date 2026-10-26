import Link from "next/link";
import { LogOut, ReceiptText, UserRound } from "lucide-react";
import type { Dictionary } from "@/i18n/dictionaries";
import type { Locale } from "@/i18n/config";
import { Button } from "@/components/ui/button";
import { getSessionUser } from "@/lib/auth/session";
import { signOut } from "@/lib/auth/actions";
import { fill } from "@/lib/utils";

/** Sign-in button for guests; name, orders and sign-out for signed-in users. Reads cookies: keep it under <Suspense>. */
export async function HeaderAccount({ locale, t }: { locale: Locale; t: Dictionary["auth"] }) {
  const user = await getSessionUser();
  if (!user) return <SignInButton locale={locale} label={t.signIn} />;

  const name = user.fullName ?? user.email ?? "";
  const section =
    user.role === "partner"
      ? "/partner"
      : user.role === "courier"
        ? "/courier"
        : user.role === "admin"
          ? "/admin"
          : null;

  return (
    <div className="flex items-center gap-2">
      <span className="hidden items-center gap-1.5 text-sm font-semibold text-butter md:inline-flex">
        <UserRound aria-hidden="true" className="size-4" />
        {fill(t.hello, { name })}
      </span>
      {section ? (
        <Button asChild size="sm" className="bg-mint text-violet">
          <Link href={`/${locale}${section}`}>{t.mySection}</Link>
        </Button>
      ) : (
        <Button
          asChild
          size="sm"
          variant="ghost"
          className="border border-courier-line text-butter hover:bg-white/10"
        >
          <Link href={`/${locale}/orders`}>
            <ReceiptText aria-hidden="true" className="size-4" />
            {t.orders}
          </Link>
        </Button>
      )}
      <form action={signOut}>
        <input type="hidden" name="locale" value={locale} />
        <Button
          type="submit"
          size="icon"
          variant="ghost"
          aria-label={t.signOut}
          className="size-10 text-butter hover:bg-white/10"
        >
          <LogOut aria-hidden="true" className="size-4" />
        </Button>
      </form>
    </div>
  );
}

export function SignInButton({ locale, label }: { locale: Locale; label: string }) {
  return (
    <Button asChild size="sm" className="bg-butter text-violet hover:bg-[#fff0a0]">
      <Link href={`/${locale}/sign-in`}>{label}</Link>
    </Button>
  );
}
