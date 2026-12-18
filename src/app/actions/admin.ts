"use server";
import { revalidatePath } from "next/cache";
import { getSession } from "@/lib/session";
import { num, run, str, strOrNull } from "@/lib/action";
import type { FormState } from "@/app/actions/auth";

/* ---------------- Equipe ---------------- */
export async function inviteMember(_: FormState, fd: FormData): Promise<FormState> {
  const { supabase, user } = await getSession();
  const email = str(fd, "email").toLowerCase();
  const role = str(fd, "role");
  if (!email || !role) return { error: "Informe e-mail e cargo." };
  if (role === "cliente" && !str(fd, "client_id")) return { error: "Escolha a empresa deste cliente." };
  const { data: existing } = await supabase.from("profiles").select("id").ilike("email", email).maybeSingle();
  if (existing) return { error: "Essa pessoa já faz parte da agência." };
  return run(() => supabase.from("invites").insert({
    email, role, full_name: str(fd, "full_name"), client_id: strOrNull(fd, "client_id"), created_by: user.id,
  }), "Convite criado. Peça para a pessoa criar a conta com este e-mail.");
}

export async function cancelInvite(fd: FormData) {
  const { supabase } = await getSession();
  await supabase.from("invites").delete().eq("id", str(fd, "id"));
  revalidatePath("/equipe");
}

export async function updateMember(_: FormState, fd: FormData): Promise<FormState> {
  const { supabase } = await getSession();
  return run(() => supabase.from("profiles").update({
    full_name: str(fd, "full_name"), role: str(fd, "role"), client_id: strOrNull(fd, "client_id"),
    active: str(fd, "active") !== "false",
  }).eq("id", str(fd, "id")), "Perfil atualizado.");
}

export async function updateMyProfile(_: FormState, fd: FormData): Promise<FormState> {
  const { supabase, user } = await getSession();
  return run(() => supabase.from("profiles").update({ full_name: str(fd, "full_name") }).eq("id", user.id), "Perfil atualizado.");
}

export async function changePassword(_: FormState, fd: FormData): Promise<FormState> {
  const { supabase } = await getSession();
  const password = str(fd, "password");
  if (password.length < 8) return { error: "A senha precisa ter pelo menos 8 caracteres." };
  const { error } = await supabase.auth.updateUser({ password });
  return error ? { error: "Não foi possível alterar a senha." } : { ok: "Senha alterada." };
}

/* ---------------- Agência ---------------- */
export async function saveAgency(_: FormState, fd: FormData): Promise<FormState> {
  const { supabase, profile } = await getSession();
  const stage_days = [1, 2, 3, 4, 5].map((n) => Math.max(1, Math.round(num(fd, `d${n}`)) || 1));
  const holidays = str(fd, "holidays").split(/[\s,;]+/).filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d));
  return run(() => supabase.from("agencies").update({ name: str(fd, "name"), stage_days, holidays }).eq("id", profile.agency_id), "Configurações salvas.");
}

/* ---------------- Metas ---------------- */
export async function saveGoal(_: FormState, fd: FormData): Promise<FormState> {
  const { supabase } = await getSession();
  const id = str(fd, "id");
  const scope = str(fd, "scope") || "agencia";
  const data = {
    title: str(fd, "title"), scope, profile_id: scope === "colaborador" ? strOrNull(fd, "profile_id") : null,
    metric: str(fd, "metric") || "entregas", target: num(fd, "target"), current_value: num(fd, "current_value"),
    period: `${str(fd, "period")}-01`,
  };
  if (!data.title) return { error: "Dê um nome à meta." };
  if (scope === "colaborador" && !data.profile_id) return { error: "Escolha o colaborador." };
  return run(() => id ? supabase.from("goals").update(data).eq("id", id) : supabase.from("goals").insert(data), "Meta salva.");
}

export async function deleteGoal(fd: FormData) {
  const { supabase } = await getSession();
  await supabase.from("goals").delete().eq("id", str(fd, "id"));
  revalidatePath("/metas");
}

/* ---------------- Calendário ---------------- */
export async function saveEvent(_: FormState, fd: FormData): Promise<FormState> {
  const { supabase, user } = await getSession();
  const id = str(fd, "id");
  const data = {
    title: str(fd, "title"), date: str(fd, "date"), time: strOrNull(fd, "time"), type: str(fd, "type") || "Reunião",
    client_id: strOrNull(fd, "client_id"), notes: strOrNull(fd, "notes"), owner_id: strOrNull(fd, "owner_id") ?? user.id,
  };
  if (!data.title || !data.date) return { error: "Informe título e data." };
  return run(() => id ? supabase.from("events").update(data).eq("id", id) : supabase.from("events").insert(data), "Evento salvo.");
}

export async function deleteEvent(fd: FormData) {
  const { supabase } = await getSession();
  await supabase.from("events").delete().eq("id", str(fd, "id"));
  revalidatePath("/calendario");
}
