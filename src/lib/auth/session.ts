import "server-only";
import { createSupabaseServerClient, supabaseEnv } from "@/lib/supabase/server";
import type { Database } from "@/types/db.types";

export type SessionUser = {
  id: string;
  email: string | null;
  fullName: string | null;
  role: Database["public"]["Enums"]["user_role"];
};

/** The signed-in user with their profile, or null. Reads cookies, so render it under <Suspense>. */
export async function getSessionUser(): Promise<SessionUser | null> {
  if (!supabaseEnv()) return null;
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  const { data: profile } = await supabase
    .from("profiles")
    .select("full_name, role")
    .eq("id", user.id)
    .single();
  return {
    id: user.id,
    email: user.email ?? null,
    fullName: profile?.full_name ?? null,
    role: profile?.role ?? "customer",
  };
}

/** Only allow redirects to pages of this site (no open redirects). */
export function safeNext(next: unknown, locale: string): string {
  const fallback = `/${locale}`;
  if (typeof next !== "string") return fallback;
  return next.startsWith(`/${locale}/`) || next === `/${locale}` ? next : fallback;
}
