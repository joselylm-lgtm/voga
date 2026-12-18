"use server";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type FormState = { error?: string; ok?: string } | undefined;

async function origin() {
  const h = await headers();
  return process.env.NEXT_PUBLIC_SITE_URL || `${h.get("x-forwarded-proto") ?? "https"}://${h.get("host")}`;
}

export async function signIn(_: FormState, fd: FormData): Promise<FormState> {
  const supabase = await createClient();
  const email = String(fd.get("email") || "").trim();
  const password = String(fd.get("password") || "");
  if (!password) {
    const { error } = await supabase.auth.signInWithOtp({ email, options: { emailRedirectTo: `${await origin()}/auth/callback`, shouldCreateUser: false } });
    if (error) return { error: "Não encontramos esse e-mail. Peça um convite à sua agência." };
    return { ok: "Enviamos um link de acesso para o seu e-mail." };
  }
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return { error: "E-mail ou senha incorretos." };
  redirect("/");
}

export async function signUp(_: FormState, fd: FormData): Promise<FormState> {
  const supabase = await createClient();
  const email = String(fd.get("email") || "").trim();
  const password = String(fd.get("password") || "");
  if (password.length < 8) return { error: "A senha precisa ter pelo menos 8 caracteres." };
  const { data, error } = await supabase.auth.signUp({
    email, password,
    options: {
      emailRedirectTo: `${await origin()}/auth/callback`,
      data: { full_name: String(fd.get("full_name") || "").trim(), agency_name: String(fd.get("agency_name") || "").trim() },
    },
  });
  if (error) return { error: error.message.includes("registered") ? "Este e-mail já tem conta. Entre pela tela de login." : "Não foi possível criar a conta. Tente novamente." };
  if (!data.session) return { ok: "Conta criada. Confirme pelo link que enviamos ao seu e-mail." };
  redirect("/");
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}
