"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { getSession } from "@/lib/session";
import { num, run, str, strOrNull } from "@/lib/action";
import { STRATEGY_FIELDS, isManager } from "@/lib/types";
import type { FormState } from "@/app/actions/auth";

function clientFields(fd: FormData) {
  return {
    company_name: str(fd, "company_name"),
    contact_name: strOrNull(fd, "contact_name"),
    phone: strOrNull(fd, "phone"), whatsapp: strOrNull(fd, "whatsapp"), email: strOrNull(fd, "email"),
    instagram: strOrNull(fd, "instagram"), facebook: strOrNull(fd, "facebook"), tiktok: strOrNull(fd, "tiktok"),
    website: strOrNull(fd, "website"), address: strOrNull(fd, "address"), segment: strOrNull(fd, "segment"),
    contract_start: strOrNull(fd, "contract_start"),
    contract_status: (str(fd, "contract_status") || "ativo") as "ativo",
    services: fd.getAll("services").map(String),
    monthly_cards: num(fd, "monthly_cards"), monthly_videos: num(fd, "monthly_videos"),
    monthly_stories: num(fd, "monthly_stories"), monthly_recordings: num(fd, "monthly_recordings"),
    social_media_id: strOrNull(fd, "social_media_id"),
  };
}

export async function saveClient(_: FormState, fd: FormData): Promise<FormState> {
  const { supabase, profile } = await getSession();
  const id = str(fd, "id");
  const data = clientFields(fd);
  if (!data.company_name) return { error: "Informe o nome da empresa." };
  let newId = id;
  const res = await run(async () => {
    if (id) {
      const { error } = await supabase.from("clients").update(data).eq("id", id);
      if (error) return { error };
    } else {
      const { data: row, error } = await supabase.from("clients").insert(data).select("id").single();
      if (error) return { error };
      newId = row.id;
    }
    if (isManager(profile.role)) {
      const { error } = await supabase.from("client_private").upsert({
        client_id: newId, agency_id: profile.agency_id,
        monthly_fee: fd.get("monthly_fee") ? num(fd, "monthly_fee") : null,
        internal_notes: strOrNull(fd, "internal_notes"),
      });
      if (error) return { error };
    }
  }, "Cliente salvo.");
  if (res?.error) return res;
  redirect(`/clientes/${newId}`);
}

export async function saveStrategy(_: FormState, fd: FormData): Promise<FormState> {
  const { supabase } = await getSession();
  const strategy = Object.fromEntries(STRATEGY_FIELDS.map(([k]) => [k, str(fd, k)]));
  return run(() => supabase.from("clients").update({ strategy }).eq("id", str(fd, "id")), "Identidade estratégica salva.");
}

export async function deleteClient(fd: FormData) {
  const { supabase } = await getSession();
  await supabase.from("clients").delete().eq("id", str(fd, "id"));
  revalidatePath("/", "layout");
  redirect("/clientes");
}

export async function registerFile(input: { client_id: string; folder: string; name: string; storage_path: string; mime: string; size: number; production_id?: string | null; stage?: number | null; demand_id?: string | null }) {
  const { supabase, user } = await getSession();
  const { error } = await supabase.from("client_files").insert({ ...input, uploaded_by: user.id });
  if (error) {
    await supabase.storage.from("client-files").remove([input.storage_path]);
    return { error: "Não foi possível registrar o arquivo." };
  }
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function deleteFile(fd: FormData) {
  const { supabase } = await getSession();
  const id = str(fd, "id");
  const { data } = await supabase.from("client_files").select("storage_path").eq("id", id).single();
  const { error } = await supabase.from("client_files").delete().eq("id", id);
  if (!error && data) await supabase.storage.from("client-files").remove([data.storage_path]);
  revalidatePath("/", "layout");
}
