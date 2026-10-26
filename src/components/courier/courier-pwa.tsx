"use client";

import { useEffect, useState } from "react";
import { Download } from "lucide-react";
import type { Locale } from "@/i18n/config";

/** Chromium's install prompt event (not in the DOM typings yet). */
type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

/**
 * Registers the courier service worker (offline screen) and shows an install button
 * when the browser offers to install the courier app. Renders nothing otherwise
 * (already installed, iOS, or unsupported browsers).
 */
export function CourierPwa({ locale, label, hint }: { locale: Locale; label: string; hint: string }) {
  const [installEvent, setInstallEvent] = useState<BeforeInstallPromptEvent | null>(null);

  useEffect(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker
        .register("/courier-sw.js", { scope: `/${locale}/courier`, updateViaCache: "none" })
        .catch(() => {
          // Offline support is a bonus; the app works without it.
        });
    }

    const onPrompt = (event: Event) => {
      event.preventDefault();
      setInstallEvent(event as BeforeInstallPromptEvent);
    };
    const onInstalled = () => setInstallEvent(null);
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, [locale]);

  if (!installEvent) return null;

  async function install() {
    if (!installEvent) return;
    await installEvent.prompt();
    await installEvent.userChoice;
    // The event can only be used once.
    setInstallEvent(null);
  }

  return (
    <button
      type="button"
      onClick={install}
      title={hint}
      className="inline-flex min-h-11 items-center gap-2 rounded-button bg-mint px-3 text-sm font-extrabold text-violet hover:brightness-95 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-butter"
    >
      <Download aria-hidden="true" className="size-4" />
      {label}
    </button>
  );
}
