"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { LocateFixed, MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";
import { matchZone, zoneAt, zones } from "@/lib/zones";
import type { Locale } from "@/i18n/config";

type AreaSearchProps = {
  locale: Locale;
  t: {
    addressLabel: string;
    addressPlaceholder: string;
    useLocation: string;
    search: string;
    notFound: string;
    locating: string;
    locationDenied: string;
  };
};

/**
 * Hero search: type an area (or use the browser's location) and jump to that
 * area's restaurants. Matching runs on the client against the delivery zones.
 */
export function AreaSearch({ locale, t }: AreaSearchProps) {
  const router = useRouter();
  const [message, setMessage] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);
  const names = zones.map((z) => z.name[locale]).join("، ");

  function go(slug: string) {
    setMessage(null);
    router.push(`/${locale}/area/${slug}`);
  }

  function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const query = String(new FormData(event.currentTarget).get("address") ?? "");
    const zone = matchZone(query);
    if (zone) go(zone.slug);
    else setMessage(t.notFound.replace("{areas}", names));
  }

  function locate() {
    if (!("geolocation" in navigator)) {
      setMessage(t.locationDenied);
      return;
    }
    setLocating(true);
    setMessage(null);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setLocating(false);
        const zone = zoneAt(coords.latitude, coords.longitude);
        if (zone) go(zone.slug);
        else setMessage(t.notFound.replace("{areas}", names));
      },
      () => {
        setLocating(false);
        setMessage(t.locationDenied);
      },
      { timeout: 10000, maximumAge: 300000 },
    );
  }

  return (
    <div className="flex max-w-2xl flex-col gap-3">
      <form className="flex flex-wrap gap-2 rounded-card bg-paper p-2" onSubmit={onSubmit}>
        <label className="flex min-h-14 flex-1 basis-72 items-center gap-3 px-3 text-violet">
          <MapPin aria-hidden="true" className="size-5 shrink-0" />
          <span className="sr-only">{t.addressLabel}</span>
          <input
            name="address"
            list="sekka-areas"
            autoComplete="off"
            placeholder={t.addressPlaceholder}
            className="min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-muted"
          />
          <datalist id="sekka-areas">
            {zones.map((z) => (
              <option key={z.slug} value={z.name[locale]} />
            ))}
          </datalist>
        </label>
        <Button
          type="button"
          variant="outline"
          className="h-14 border-line bg-card"
          onClick={locate}
          disabled={locating}
        >
          <LocateFixed aria-hidden="true" className="size-5" />
          {locating ? t.locating : t.useLocation}
        </Button>
        <Button type="submit" size="lg">
          {t.search}
        </Button>
      </form>
      <p role="status" className="min-h-6 text-base font-semibold text-butter">
        {message}
      </p>
    </div>
  );
}
