"use client";

import { useActionState } from "react";
import { Bike, ChefHat, ShieldCheck, ShoppingBag } from "lucide-react";
import type { Dictionary } from "@/i18n/dictionaries";
import type { Locale } from "@/i18n/config";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { signInAsDemo, signInWithPassword, type AuthState } from "@/lib/auth/actions";
import { cn } from "@/lib/utils";

type SignInPanelProps = {
  locale: Locale;
  next?: string;
  t: Dictionary["auth"];
  /** Compact = only the demo customer button + email form (used inside checkout). */
  compact?: boolean;
};

const initial: AuthState = { error: null };

export function SignInPanel({ locale, next, t, compact = false }: SignInPanelProps) {
  const [demoState, demoAction, demoPending] = useActionState(signInAsDemo, initial);
  const [pwState, pwAction, pwPending] = useActionState(signInWithPassword, initial);
  const error = demoState.error ?? pwState.error;

  const staff = [
    { role: "partner", label: t.demoPartner, Icon: ChefHat },
    { role: "courier", label: t.demoCourier, Icon: Bike },
    { role: "admin", label: t.demoAdmin, Icon: ShieldCheck },
  ] as const;

  return (
    <div className="flex flex-col gap-6">
      <form action={demoAction} className="flex flex-col gap-3">
        <input type="hidden" name="locale" value={locale} />
        <input type="hidden" name="next" value={next ?? ""} />
        <Button
          type="submit"
          name="role"
          value="customer"
          size="lg"
          disabled={demoPending}
          className="w-full"
        >
          <ShoppingBag aria-hidden="true" className="size-5" />
          {demoPending ? t.pending : t.demoCustomer}
        </Button>
        {!compact ? (
          <div className="grid grid-cols-3 gap-2">
            {staff.map(({ role, label, Icon }) => (
              <Button
                key={role}
                type="submit"
                name="role"
                value={role}
                variant="outline"
                disabled={demoPending}
                className="h-auto flex-col gap-1 py-3 text-sm whitespace-normal"
              >
                <Icon aria-hidden="true" className="size-5" />
                {label}
              </Button>
            ))}
          </div>
        ) : null}
      </form>

      <div className="flex items-center gap-3 text-sm text-muted">
        <span className="h-0.5 flex-1 bg-line" />
        {t.or}
        <span className="h-0.5 flex-1 bg-line" />
      </div>

      <form action={pwAction} className="flex flex-col gap-4">
        <input type="hidden" name="locale" value={locale} />
        <input type="hidden" name="next" value={next ?? ""} />
        <Input label={t.email} name="email" type="email" autoComplete="email" dir="ltr" required />
        <Input
          label={t.password}
          name="password"
          type="password"
          autoComplete="current-password"
          dir="ltr"
          required
        />
        <Button type="submit" variant="dark" size="lg" disabled={pwPending}>
          {pwPending ? t.pending : t.submit}
        </Button>
      </form>

      <p
        role="alert"
        aria-live="polite"
        className={cn("text-sm font-semibold text-pink-ink", !error && "sr-only")}
      >
        {error === "invalid" ? t.errorInvalid : error === "failed" ? t.errorFailed : ""}
      </p>
      <p className="text-xs text-muted">{t.phoneSoon}</p>
    </div>
  );
}
