import type { ReactNode } from "react";
import Link from "next/link";
import { getDictionary, getLocale } from "@/i18n/dictionaries";
import { createSupabaseServerClient, supabaseEnv } from "@/lib/supabase/server";
import type { Database } from "@/types/db.types";

export type Role = Database["public"]["Enums"]["user_role"];

type Access = { ok: true } | { ok: false; reason: "not-configured" | "required" };

/** Checks the signed-in user's role from `profiles`. Admins can open every section. */
export async function checkRole(role: Role): Promise<Access> {
  if (!supabaseEnv()) return { ok: false, reason: "not-configured" };
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, reason: "required" };
  const { data: profile } = await supabase.from("profiles").select("role").eq("id", user.id).single();
  if (!profile || (profile.role !== role && profile.role !== "admin")) {
    return { ok: false, reason: "required" };
  }
  return { ok: true };
}

/** Server Component that renders children only for users with `role`. Wrap it in <Suspense>. */
export async function RoleGuard({ role, children }: { role: Role; children: ReactNode }) {
  const access = await checkRole(role);
  if (access.ok) return <>{children}</>;
  const [dict, locale] = await Promise.all([getDictionary(), getLocale()]);
  return (
    <main className="mx-auto flex w-full max-w-lg flex-1 flex-col items-center justify-center gap-4 p-6 text-center">
      <p className="text-lg font-semibold">
        {access.reason === "not-configured" ? dict.auth.notConfigured : dict.auth.required}
      </p>
      {access.reason === "required" ? (
        <Link href={`/${locale}/sign-in`} className="rounded-button bg-violet px-5 py-3 font-bold text-mint">
          {dict.auth.signIn}
        </Link>
      ) : null}
      <Link href={`/${locale}`} className="font-bold underline underline-offset-4">
        {dict.sections.backHome}
      </Link>
    </main>
  );
}
