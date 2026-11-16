"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { isLocale } from "@/i18n/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { safeNext } from "@/lib/auth/session";

import { DEMO_ACCOUNTS, DEMO_PASSWORD } from "@/lib/auth/demo-accounts";
import { normalizeEgyptianPhone } from "@/lib/auth/phone";

const DEMO_HOME = { customer: "", partner: "/partner", courier: "/courier", admin: "/admin" } as const;

export type AuthState = { error: "invalid" | "failed" | null };

const passwordSchema = z.object({
  email: z.email(),
  password: z.string().min(6).max(72),
  locale: z.string().refine(isLocale),
  next: z.string().optional(),
});

export async function signInWithPassword(_prev: AuthState, form: FormData): Promise<AuthState> {
  const parsed = passwordSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: "invalid" };
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.password,
  });
  if (error) return { error: "failed" };
  redirect(safeNext(parsed.data.next, parsed.data.locale));
}

const demoSchema = z.object({
  role: z.enum(["customer", "partner", "courier", "admin"]),
  locale: z.string().refine(isLocale),
  next: z.string().optional(),
});

/** One-click sign-in as a seeded demo account. Customers go back where they came from; staff go to their section. */
export async function signInAsDemo(_prev: AuthState, form: FormData): Promise<AuthState> {
  const parsed = demoSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: "invalid" };
  const { role, locale, next } = parsed.data;
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: DEMO_ACCOUNTS[role],
    password: DEMO_PASSWORD,
  });
  if (error) return { error: "failed" };
  redirect(role === "customer" ? safeNext(next, locale) : `/${locale}${DEMO_HOME[role]}`);
}

export type PhoneState = {
  /** `code` once a code has been sent to `phone`. */
  step: "phone" | "code";
  phone: string | null;
  error: "phone" | "rate" | "code" | "failed" | null;
};

const phoneRequestSchema = z.object({ phone: z.string().max(30) });

/**
 * Step 1 of phone sign-in: send a 6-digit SMS code (Supabase Auth, phone provider).
 * New numbers get a customer account; the code is never seen by this app.
 */
export async function requestPhoneCode(_prev: PhoneState, form: FormData): Promise<PhoneState> {
  const parsed = phoneRequestSchema.safeParse(Object.fromEntries(form));
  const phone = parsed.success ? normalizeEgyptianPhone(parsed.data.phone) : null;
  if (!phone) return { step: "phone", phone: null, error: "phone" };
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.signInWithOtp({ phone });
  if (error) {
    return { step: "phone", phone: null, error: error.status === 429 ? "rate" : "failed" };
  }
  return { step: "code", phone, error: null };
}

const phoneVerifySchema = z.object({
  phone: z.string().regex(/^\+201[0125]\d{8}$/),
  code: z.string().regex(/^\d{6}$/),
  locale: z.string().refine(isLocale),
  next: z.string().optional(),
});

/** Step 2: check the code and start the session. */
export async function verifyPhoneCode(_prev: PhoneState, form: FormData): Promise<PhoneState> {
  const raw = Object.fromEntries(form);
  const code = String(raw.code ?? "").replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660));
  const parsed = phoneVerifySchema.safeParse({ ...raw, code: code.replace(/\s/g, "") });
  if (!parsed.success) {
    const phone = typeof raw.phone === "string" ? raw.phone : null;
    return { step: phone ? "code" : "phone", phone, error: "code" };
  }
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.verifyOtp({
    phone: parsed.data.phone,
    token: parsed.data.code,
    type: "sms",
  });
  if (error) return { step: "code", phone: parsed.data.phone, error: "code" };
  redirect(safeNext(parsed.data.next, parsed.data.locale));
}

export async function signOut(form: FormData) {
  const locale = String(form.get("locale"));
  const supabase = await createSupabaseServerClient();
  await supabase.auth.signOut();
  redirect(isLocale(locale) ? `/${locale}` : "/");
}
