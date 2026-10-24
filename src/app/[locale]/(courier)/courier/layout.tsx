import { Suspense } from "react";
import { RoleGuard } from "@/lib/auth/role-guard";
import { GuardFallback } from "@/components/layout/guard-fallback";

export default function CourierLayout({ children }: LayoutProps<"/[locale]/courier">) {
  return (
    <Suspense fallback={<GuardFallback dark />}>
      <RoleGuard role="courier">{children}</RoleGuard>
    </Suspense>
  );
}
