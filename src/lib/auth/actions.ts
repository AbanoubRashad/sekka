"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { isLocale } from "@/i18n/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { safeNext } from "@/lib/auth/session";

/** Public demo accounts from the seed (see supabase/seed.sql). */
const DEMO_PASSWORD = "sekka-demo-2026";
const DEMO_ACCOUNTS = {
  customer: "customer@sekka.demo",
  partner: "partner@sekka.demo",
  courier: "courier01@sekka.demo",
  admin: "admin@sekka.demo",
} as const;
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

export async function signOut(form: FormData) {
  const locale = String(form.get("locale"));
  const supabase = await createSupabaseServerClient();
  await supabase.auth.signOut();
  redirect(isLocale(locale) ? `/${locale}` : "/");
}
