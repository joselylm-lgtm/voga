import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Agency, Profile, Role } from "@/lib/types";

export const getSession = cache(async () => {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const { data: profile } = await supabase.from("profiles").select("*").eq("id", user.id).maybeSingle<Profile>();
  if (!profile || !profile.active) redirect("/login?erro=sem-acesso");
  const { data: agency } = await supabase.from("agencies").select("*").eq("id", profile.agency_id).single<Agency>();
  return { supabase, user, profile, agency: agency! };
});

/** Bloqueia a página para cargos fora da lista */
export async function requireRole(roles: Role[]) {
  const s = await getSession();
  if (!roles.includes(s.profile.role)) redirect(s.profile.role === "cliente" ? "/portal" : "/dashboard");
  return s;
}
