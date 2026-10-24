import { Suspense } from "react";
import { RoleGuard } from "@/lib/auth/role-guard";
import { GuardFallback } from "@/components/layout/guard-fallback";

export default function AdminLayout({ children }: LayoutProps<"/[locale]/admin">) {
  return (
    <Suspense fallback={<GuardFallback />}>
      <RoleGuard role="admin">{children}</RoleGuard>
    </Suspense>
  );
}
