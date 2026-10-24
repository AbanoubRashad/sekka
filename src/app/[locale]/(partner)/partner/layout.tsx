import { Suspense } from "react";
import { RoleGuard } from "@/lib/auth/role-guard";
import { GuardFallback } from "@/components/layout/guard-fallback";

export default function PartnerLayout({ children }: LayoutProps<"/[locale]/partner">) {
  return (
    <Suspense fallback={<GuardFallback />}>
      <RoleGuard role="partner">{children}</RoleGuard>
    </Suspense>
  );
}
