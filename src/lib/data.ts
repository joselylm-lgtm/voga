import "server-only";
import { cache } from "react";
import { getSession } from "@/lib/session";
import type { Client, Correction, Demand, Goal, Production, Profile, Stage } from "@/lib/types";

/** Tudo o que o usuário pode ver (a RLS do banco já filtra por cargo). */
export const loadWorkspace = cache(async () => {
  const { supabase, profile, agency } = await getSession();
  const [profiles, clients, productions, stages, demands, corrections, goals] = await Promise.all([
    supabase.from("profiles").select("*").order("full_name"),
    supabase.from("clients").select("*").order("company_name"),
    supabase.from("productions").select("*").order("month", { ascending: false }),
    supabase.from("production_stages").select("*"),
    supabase.from("demands").select("*").order("due_date", { ascending: true, nullsFirst: false }),
    supabase.from("corrections").select("*").order("created_at", { ascending: false }),
    supabase.from("goals").select("*"),
  ]);
  return {
    me: profile,
    agency,
    profiles: (profiles.data ?? []) as Profile[],
    clients: (clients.data ?? []) as Client[],
    productions: (productions.data ?? []) as Production[],
    stages: (stages.data ?? []) as Stage[],
    demands: (demands.data ?? []) as Demand[],
    corrections: (corrections.data ?? []) as Correction[],
    goals: (goals.data ?? []) as Goal[],
  };
});
export type Workspace = Awaited<ReturnType<typeof loadWorkspace>>;
