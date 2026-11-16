"use client";

import { useActionState, useState } from "react";
import { Bike, ChefHat, ShieldCheck, ShoppingBag } from "lucide-react";
import type { Dictionary } from "@/i18n/dictionaries";
import type { Locale } from "@/i18n/config";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  requestPhoneCode,
  signInAsDemo,
  signInWithPassword,
  verifyPhoneCode,
  type AuthState,
  type PhoneState,
} from "@/lib/auth/actions";
import { formatEgyptianPhone } from "@/lib/auth/phone";
import { fill } from "@/lib/utils";
import { cn } from "@/lib/utils";

type SignInPanelProps = {
  locale: Locale;
  next?: string;
  t: Dictionary["auth"];
  /** Compact = only the demo customer button + email form (used inside checkout). */
  compact?: boolean;
};

const initial: AuthState = { error: null };
const initialPhone: PhoneState = { step: "phone", phone: null, error: null };

/** Phone sign-in needs an SMS provider in Supabase Auth; the form shows once this flag is on. */
const PHONE_OTP = process.env.NEXT_PUBLIC_PHONE_OTP === "1";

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
      {PHONE_OTP ? (
        <PhoneSignIn locale={locale} next={next} t={t} />
      ) : (
        <p className="text-xs text-muted">{t.phoneSoon}</p>
      )}
    </div>
  );
}

/** Two steps in one place: ask for the number, then for the 6-digit SMS code. */
function PhoneSignIn({ locale, next, t }: Pick<SignInPanelProps, "locale" | "next" | "t">) {
  const [sent, sendAction, sending] = useActionState(requestPhoneCode, initialPhone);
  const [checked, verifyAction, verifying] = useActionState(verifyPhoneCode, initialPhone);
  const [editing, setEditing] = useState(false);
  const phone = editing ? null : sent.phone;
  const sendError =
    sent.error === "phone"
      ? t.errorPhone
      : sent.error === "rate"
        ? t.errorRate
        : sent.error
          ? t.errorSms
          : undefined;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-3 text-sm text-muted">
        <span className="h-0.5 flex-1 bg-line" />
        {t.orPhone}
        <span className="h-0.5 flex-1 bg-line" />
      </div>

      {phone ? (
        <form action={verifyAction} className="flex flex-col gap-4">
          <input type="hidden" name="locale" value={locale} />
          <input type="hidden" name="next" value={next ?? ""} />
          <input type="hidden" name="phone" value={phone} />
          <p role="status" className="text-sm text-muted">
            {fill(t.codeSent, { phone: formatEgyptianPhone(phone) })}
          </p>
          <Input
            label={t.code}
            name="code"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9٠-٩]{6}"
            maxLength={6}
            dir="ltr"
            required
            autoFocus
            error={checked.error ? t.errorCode : undefined}
            className="text-center text-xl font-extrabold tracking-[0.4em]"
          />
          <div className="flex flex-wrap gap-2">
            <Button type="submit" variant="dark" size="lg" disabled={verifying} className="flex-1">
              {verifying ? t.pending : t.verify}
            </Button>
            <Button type="button" variant="ghost" size="lg" onClick={() => setEditing(true)}>
              {t.changePhone}
            </Button>
          </div>
        </form>
      ) : (
        <form action={sendAction} onSubmit={() => setEditing(false)} className="flex flex-col gap-4">
          <Input
            label={t.phone}
            name="phone"
            type="tel"
            inputMode="tel"
            autoComplete="tel-national"
            dir="ltr"
            placeholder="01001234567"
            required
            hint={t.phoneHint}
            error={editing ? undefined : sendError}
          />
          <Button type="submit" variant="outline" size="lg" disabled={sending}>
            {sending ? t.pending : t.sendCode}
          </Button>
        </form>
      )}
    </div>
  );
}
