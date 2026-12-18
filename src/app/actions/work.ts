"use server";
import { revalidatePath } from "next/cache";
import { getSession } from "@/lib/session";
import { run, str, strOrNull } from "@/lib/action";
import type { FormState } from "@/app/actions/auth";
import { STAGES } from "@/lib/types";

/* ---------------- Demandas ---------------- */
export async function saveDemand(_: FormState, fd: FormData): Promise<FormState> {
  const { supabase, user } = await getSession();
  const id = str(fd, "id");
  const data = {
    title: str(fd, "title"), client_id: str(fd, "client_id"), description: strOrNull(fd, "description"),
    type: str(fd, "type") || "outro", priority: str(fd, "priority") || "media",
    status: str(fd, "status") || "aberta", assignee_id: strOrNull(fd, "assignee_id"),
    due_date: strOrNull(fd, "due_date"), production_id: strOrNull(fd, "production_id"),
  };
  if (!data.title || !data.client_id) return { error: "Informe título e cliente." };
  return run(() => id
    ? supabase.from("demands").update(data).eq("id", id)
    : supabase.from("demands").insert({ ...data, created_by: user.id }), id ? "Demanda atualizada." : "Demanda criada.");
}

export async function setDemandStatus(fd: FormData) {
  const { supabase } = await getSession();
  await supabase.from("demands").update({ status: str(fd, "status") }).eq("id", str(fd, "id"));
  revalidatePath("/", "layout");
}

export async function deleteDemand(fd: FormData) {
  const { supabase } = await getSession();
  await supabase.from("demands").delete().eq("id", str(fd, "id"));
  revalidatePath("/", "layout");
}

export async function addComment(_: FormState, fd: FormData): Promise<FormState> {
  const { supabase, user, profile } = await getSession();
  const body = str(fd, "body");
  if (!body) return { error: "Escreva um comentário." };
  return run(() => supabase.from("demand_comments").insert({ demand_id: str(fd, "demand_id"), body, author_id: user.id, agency_id: profile.agency_id }), "Comentário enviado.");
}

export async function reviewDemand(_: FormState, fd: FormData): Promise<FormState> {
  const { supabase } = await getSession();
  const approved = str(fd, "decision") === "aprovar";
  return run(() => supabase.rpc("review_demand", { p_demand: str(fd, "id"), p_approved: approved, p_comment: str(fd, "comment") }),
    approved ? "Aprovado." : "Ajustes solicitados.");
}

/* ---------------- Produção ---------------- */
export async function createProduction(_: FormState, fd: FormData): Promise<FormState> {
  const { supabase } = await getSession();
  const month = str(fd, "month");
  return run(() => supabase.rpc("create_production", {
    p_client: str(fd, "client_id"), p_month: `${month}-01`, p_start: str(fd, "start"),
    p_social: strOrNull(fd, "social_id"), p_designer: strOrNull(fd, "designer_id"),
    p_videomaker: strOrNull(fd, "videomaker_id"), p_editor: strOrNull(fd, "editor_id"),
  }), "Produção criada.");
}

export async function updateProductionTeam(_: FormState, fd: FormData): Promise<FormState> {
  const { supabase } = await getSession();
  return run(() => supabase.from("productions").update({
    social_id: strOrNull(fd, "social_id"), designer_id: strOrNull(fd, "designer_id"),
    videomaker_id: strOrNull(fd, "videomaker_id"), editor_id: strOrNull(fd, "editor_id"),
  }).eq("id", str(fd, "id")), "Equipe atualizada.");
}

export async function toggleCheck(productionId: string, stage: number, key: string, value: boolean) {
  const { supabase } = await getSession();
  const { data } = await supabase.from("production_stages").select("checklist").eq("production_id", productionId).eq("stage", stage).single();
  const checklist = { ...(data?.checklist ?? {}), [key]: value };
  const { error } = await supabase.from("production_stages").update({ checklist }).eq("production_id", productionId).eq("stage", stage);
  revalidatePath(`/producao/${productionId}`);
  return { error: error ? "Sem permissão para editar esta etapa." : undefined };
}

export async function saveStageNotes(_: FormState, fd: FormData): Promise<FormState> {
  const { supabase } = await getSession();
  return run(() => supabase.from("production_stages").update({ notes: str(fd, "notes") })
    .eq("production_id", str(fd, "production_id")).eq("stage", Number(str(fd, "stage"))), "Anotações salvas.");
}

export async function saveStageDue(_: FormState, fd: FormData): Promise<FormState> {
  const { supabase } = await getSession();
  return run(() => supabase.from("production_stages").update({ due_on: str(fd, "due_on") })
    .eq("production_id", str(fd, "production_id")).eq("stage", Number(str(fd, "stage"))), "Prazo atualizado.");
}

export async function advanceStage(_: FormState, fd: FormData): Promise<FormState> {
  const { supabase } = await getSession();
  const stage = Number(str(fd, "stage"));
  return run(() => supabase.rpc("advance_stage", { p_production: str(fd, "id") }),
    stage === 4 ? "Enviado para aprovação do cliente." : `${STAGES[stage - 1]?.name ?? "Etapa"} concluída.`);
}

export async function reviewProduction(_: FormState, fd: FormData): Promise<FormState> {
  const { supabase } = await getSession();
  const approved = str(fd, "decision") === "aprovar";
  return run(() => supabase.rpc("review_production", { p_production: str(fd, "id"), p_approved: approved, p_comment: str(fd, "comment") }),
    approved ? "Conteúdo aprovado." : "Ajustes solicitados.");
}

export async function deleteProduction(fd: FormData) {
  const { supabase } = await getSession();
  await supabase.from("productions").delete().eq("id", str(fd, "id"));
  revalidatePath("/", "layout");
}

/* ---------------- Correções ---------------- */
export async function saveCorrection(_: FormState, fd: FormData): Promise<FormState> {
  const { supabase, user } = await getSession();
  const id = str(fd, "id");
  const data = {
    client_id: str(fd, "client_id"), description: str(fd, "description"),
    demand_id: strOrNull(fd, "demand_id"), production_id: strOrNull(fd, "production_id"),
    assignee_id: strOrNull(fd, "assignee_id"), due_date: strOrNull(fd, "due_date"),
    origin: (str(fd, "origin") || "interna") as "interna",
    status: (str(fd, "status") || "pendente") as "pendente",
  };
  if (!data.client_id || !data.description) return { error: "Informe cliente e descrição." };
  return run(async () => {
    if (id) return supabase.from("corrections").update(data).eq("id", id);
    const r = await supabase.from("corrections").insert({ ...data, requested_by: user.id });
    if (!r.error && data.demand_id) await supabase.from("demands").update({ status: "correcao" }).eq("id", data.demand_id);
    return r;
  }, id ? "Correção atualizada." : "Correção registrada.");
}

export async function setCorrectionStatus(fd: FormData) {
  const { supabase } = await getSession();
  await supabase.from("corrections").update({ status: str(fd, "status") }).eq("id", str(fd, "id"));
  revalidatePath("/", "layout");
}
