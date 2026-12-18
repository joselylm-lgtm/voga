import "server-only";
import { revalidatePath } from "next/cache";
import type { FormState } from "@/app/actions/auth";

export const str = (fd: FormData, k: string) => { const v = fd.get(k); return v == null ? "" : String(v).trim(); };
export const strOrNull = (fd: FormData, k: string) => str(fd, k) || null;
export const num = (fd: FormData, k: string) => { const v = str(fd, k); return v === "" ? 0 : Number(v.replace(",", ".")) || 0; };

export function pgError(e: { message?: string; code?: string } | null | undefined): string {
  if (!e) return "Algo deu errado.";
  if (e.code === "42501" || /row-level security/i.test(e.message ?? "")) return "Você não tem permissão para esta ação.";
  if (e.code === "23505") return "Já existe um registro igual.";
  if (e.code === "P0001" && e.message) return e.message;
  return "Não foi possível salvar. Tente novamente.";
}

/** Executa uma ação, revalida o app e devolve o estado para o formulário */
type PgErr = { message?: string; code?: string } | null | undefined;
export async function run(fn: () => PromiseLike<unknown>, ok = "Salvo."): Promise<FormState> {
  try {
    const r = (await fn()) as { error?: PgErr } | undefined;
    if (r && r.error) return { error: pgError(r.error) };
  } catch (e) {
    return { error: e instanceof Error && e.message.startsWith("!") ? e.message.slice(1) : pgError(e as { message?: string }) };
  }
  revalidatePath("/", "layout");
  return { ok };
}
