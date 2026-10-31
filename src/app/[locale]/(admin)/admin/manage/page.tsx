import { Suspense } from "react";
import type { Metadata } from "next";
import { getDictionary, getLocale } from "@/i18n/dictionaries";
import { AppHeader } from "@/components/layout/app-header";
import { AdminManage } from "@/components/admin/admin-manage";
import { loadAdminManage } from "@/lib/admin/data";

// Rendered behind a role guard, so it cannot be prerendered for instant navigation.
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
  const dict = await getDictionary();
  return { title: dict.admin.manage.title, robots: { index: false } };
}

export default async function AdminManagePage() {
  const dict = await getDictionary();
  return (
    <>
      <AppHeader title={dict.admin.title} path="/admin/manage" />
      <main className="flex-1 bg-paper">
        <Suspense
          fallback={
            <div className="mx-auto flex max-w-[1400px] flex-col gap-4 px-6 py-6">
              <div className="h-48 animate-pulse rounded-card bg-line/60 motion-reduce:animate-none" />
              <div className="h-96 animate-pulse rounded-card bg-line/60 motion-reduce:animate-none" />
            </div>
          }
        >
          <Content />
        </Suspense>
      </main>
    </>
  );
}

async function Content() {
  const [dict, locale, data] = await Promise.all([getDictionary(), getLocale(), loadAdminManage()]);
  return (
    <AdminManage
      locale={locale}
      t={dict.admin}
      restaurants={data.restaurants}
      couriers={data.couriers}
      vehicles={dict.tracking.vehicle}
      zones={data.zones}
    />
  );
}
