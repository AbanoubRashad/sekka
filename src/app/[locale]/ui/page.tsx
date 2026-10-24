import type { Metadata } from "next";
import { locales, localeDir, type Locale } from "@/i18n/config";
import { loadDictionary, type Dictionary } from "@/i18n/dictionaries";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, LetterTile } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Sheet } from "@/components/ui/sheet";
import { RestaurantCard } from "@/components/catalog/restaurant-card";
import { MenuItemRow } from "@/components/catalog/menu-item-row";

export const metadata: Metadata = { title: "UI", robots: { index: false } };

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-sm font-semibold text-muted">{title}</h2>
      <div className="flex flex-wrap items-center gap-3">{children}</div>
    </section>
  );
}

function Panel({ locale, t }: { locale: Locale; t: Dictionary }) {
  return (
    <div
      dir={localeDir[locale]}
      lang={locale}
      className="flex min-w-0 flex-[1_1_480px] flex-col gap-8 rounded-card-lg bg-paper p-6"
    >
      <p className="text-xs font-bold tracking-widest text-muted uppercase">
        {locale} · {localeDir[locale]}
      </p>
      <Section title={t.ui.buttons}>
        <Button>{t.ui.primary}</Button>
        <Button variant="dark">{t.ui.primary}</Button>
        <Button variant="outline">{t.ui.secondary}</Button>
        <Button variant="ghost">{t.ui.ghost}</Button>
        <Button variant="danger">{t.ui.danger}</Button>
        <Button size="lg">{t.ui.primary}</Button>
        <Button disabled>{t.ui.primary}</Button>
      </Section>
      <Section title={t.ui.inputs}>
        <div className="w-full max-w-sm">
          <Input
            label={t.ui.phone}
            hint={t.ui.phoneHint}
            inputMode="tel"
            placeholder="01x xxxx xxxx"
            dir="ltr"
          />
        </div>
      </Section>
      <Section title={t.ui.badges}>
        <Badge tone="success">{t.ui.open}</Badge>
        <Badge tone="alert">{t.ui.busy}</Badge>
        <Badge tone="violet">{t.ui.free}</Badge>
        <Badge tone="pink" sticker tilt="left">
          {t.ui.new}
        </Badge>
        <Badge tone="butter" sticker tilt="right">
          {t.ui.tab2}
        </Badge>
        <Badge tone="mint" sticker>
          {t.ui.tab3}
        </Badge>
      </Section>
      <Section title={t.ui.cards}>
        <Card className="flex w-full max-w-sm items-center gap-4">
          <LetterTile letter={t.ui.restaurantName.charAt(0)} />
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <span className="text-lg font-bold">{t.ui.restaurantName}</span>
            <span className="text-sm text-muted">{t.ui.restaurantMeta}</span>
            <Badge tone="mint" className="self-start">
              {t.ui.free}
            </Badge>
          </div>
        </Card>
        <Card className="w-full max-w-sm border-dashed border-violet">
          <span className="text-2xl font-extrabold">{t.ui.price}</span>
        </Card>
      </Section>
      <Section title={t.ui.photos}>
        <RestaurantCard
          name={t.ui.restaurantName}
          meta={t.ui.restaurantMeta}
          coverPath="/sample/dishes/jumbo-koshary.webp"
          badge={t.ui.free}
          className="w-full max-w-sm"
        />
        <div className="flex w-full max-w-sm flex-col gap-3">
          <MenuItemRow
            name={t.ui.itemName}
            description={t.ui.itemDesc}
            price={t.ui.price1}
            imagePath="/sample/dishes/mixed-cheese-feteer.webp"
            addLabel={t.ui.add}
          />
          <MenuItemRow
            name={t.ui.itemName2}
            description={t.ui.itemDesc2}
            price={t.ui.price2}
            imagePath="/sample/dishes/koshary-with-liver.webp"
            addLabel={t.ui.add}
          />
        </div>
      </Section>
      <Section title={t.ui.tabs}>
        <Tabs defaultValue="a" dir={localeDir[locale]} className="w-full">
          <TabsList>
            <TabsTrigger value="a">{t.ui.tab1}</TabsTrigger>
            <TabsTrigger value="b">{t.ui.tab2}</TabsTrigger>
            <TabsTrigger value="c">{t.ui.tab3}</TabsTrigger>
          </TabsList>
          <TabsContent value="a" className="pt-3 text-muted">
            {t.ui.tabBody} 1
          </TabsContent>
          <TabsContent value="b" className="pt-3 text-muted">
            {t.ui.tabBody} 2
          </TabsContent>
          <TabsContent value="c" className="pt-3 text-muted">
            {t.ui.tabBody} 3
          </TabsContent>
        </Tabs>
      </Section>
      <Section title={t.ui.sheet}>
        <Sheet
          title={t.ui.sheetTitle}
          closeLabel={t.ui.close}
          trigger={<Button variant="outline">{t.ui.openSheet}</Button>}
        >
          <p className="text-muted">{t.ui.sheetBody}</p>
        </Sheet>
      </Section>
    </div>
  );
}

export default async function UiPage() {
  const dicts = await Promise.all(locales.map((l) => loadDictionary(l)));
  return (
    <main className="mx-auto flex w-full max-w-[1400px] flex-col gap-6 p-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-3xl font-extrabold">{dicts[0].ui.title}</h1>
        <p className="text-muted">{dicts[0].ui.intro}</p>
      </div>
      <div className="flex flex-wrap gap-6">
        {locales.map((l, i) => (
          <Panel key={l} locale={l} t={dicts[i]} />
        ))}
      </div>
    </main>
  );
}
