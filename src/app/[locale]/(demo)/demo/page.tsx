import type { Metadata } from "next";
import { Bike, ChefHat, ShieldCheck, ShoppingBag } from "lucide-react";
import { getDictionary, getLocale } from "@/i18n/dictionaries";
import { SiteHeader } from "@/components/layout/site-header";
import { RoadLine } from "@/components/layout/road-line";
import { Badge } from "@/components/ui/badge";
import { DemoRoleButton } from "@/components/demo/demo-role-button";
import { StartDemoButton } from "@/components/demo/start-demo-button";
import { startDemo } from "@/lib/demo/actions";
import { formatNumber } from "@/lib/format";

export async function generateMetadata(): Promise<Metadata> {
  const dict = await getDictionary();
  return { title: dict.demo.title, description: dict.demo.subtitle };
}

const ROLES = [
  { key: "customer", icon: ShoppingBag },
  { key: "partner", icon: ChefHat },
  { key: "courier", icon: Bike },
  { key: "admin", icon: ShieldCheck },
] as const;

export default async function DemoPage() {
  const [dict, locale] = await Promise.all([getDictionary(), getLocale()]);
  const t = dict.demo;
  return (
    <>
      <SiteHeader />
      <main className="flex-1">
        <section className="relative overflow-hidden bg-violet text-butter">
          <RoadLine className="absolute inset-0 size-full opacity-60" />
          <div className="relative mx-auto flex max-w-[1100px] flex-col items-start gap-6 px-6 pt-16 pb-20">
            <Badge tone="pink" sticker tilt="left">
              {t.badge}
            </Badge>
            <h1 className="text-4xl leading-tight font-extrabold md:text-6xl">{t.title}</h1>
            <p className="max-w-2xl text-lg leading-relaxed text-on-dark-muted">{t.subtitle}</p>
            <form action={startDemo}>
              <input type="hidden" name="locale" value={locale} />
              <StartDemoButton label={t.start} pendingLabel={t.starting} />
            </form>
          </div>
        </section>

        <div className="mx-auto flex max-w-[1100px] flex-col gap-14 px-6 py-14">
          <section aria-labelledby="how-title" className="flex flex-col gap-5">
            <h2 id="how-title" className="text-2xl font-extrabold md:text-3xl">
              {t.howTitle}
            </h2>
            <ol className="grid gap-4 md:grid-cols-2">
              {t.how.map((line, i) => (
                <li key={line} className="flex gap-4 rounded-card border-2 border-line bg-card p-5">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-mint text-lg font-extrabold">
                    {formatNumber(i + 1, locale)}
                  </span>
                  <p className="leading-relaxed">{line}</p>
                </li>
              ))}
            </ol>
          </section>

          <section aria-labelledby="roles-title" className="flex flex-col gap-5">
            <div className="flex flex-col gap-2">
              <h2 id="roles-title" className="text-2xl font-extrabold md:text-3xl">
                {t.rolesTitle}
              </h2>
              <p className="text-muted">{t.rolesHint}</p>
            </div>
            <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {ROLES.map(({ key, icon: Icon }) => (
                <li key={key} className="flex flex-col gap-3 rounded-card border-2 border-violet bg-card p-5">
                  <Icon aria-hidden="true" className="size-8" />
                  <h3 className="text-xl font-extrabold">{t.roles[key].title}</h3>
                  <p className="flex-1 text-sm text-muted">{t.roles[key].body}</p>
                  <DemoRoleButton
                    role={key}
                    locale={locale}
                    label={t.roles[key].cta}
                    pendingLabel={dict.auth.pending}
                  />
                </li>
              ))}
            </ul>
          </section>
        </div>
      </main>
    </>
  );
}
