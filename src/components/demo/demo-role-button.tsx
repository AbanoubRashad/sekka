"use client";

import { useActionState } from "react";
import { signInAsDemo, type AuthState } from "@/lib/auth/actions";
import { Button } from "@/components/ui/button";

/** Signs in as one of the seeded demo accounts and opens that role's section. */
export function DemoRoleButton({
  role,
  locale,
  label,
  pendingLabel,
}: {
  role: "customer" | "partner" | "courier" | "admin";
  locale: string;
  label: string;
  pendingLabel: string;
}) {
  const [, action, pending] = useActionState<AuthState, FormData>(signInAsDemo, { error: null });
  return (
    <form action={action}>
      <input type="hidden" name="role" value={role} />
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="next" value={`/${locale}`} />
      <Button type="submit" variant="outline" className="w-full" disabled={pending}>
        {pending ? pendingLabel : label}
      </Button>
    </form>
  );
}
