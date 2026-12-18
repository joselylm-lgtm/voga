import Link from "next/link";
import { Plus } from "lucide-react";
import { loadWorkspace } from "@/lib/data";
import { requireRole } from "@/lib/session";
import { rolesFor } from "@/lib/nav";
import { productionLate, stageOf, stageOwners } from "@/lib/metrics";
import { STAGES, STAGE_DONE_LABEL, isManager } from "@/lib/types";
import { addMonths, cn, currentMonth, fmtMonth } from "@/lib/utils";
import { Avatar, Badge, DueBadge, Empty, PageHeader, StageDots } from "@/components/ui";
import { FilterBar } from "@/components/FilterBar";
import { Modal } from "@/components/Modal";
import { ProductionForm } from "@/components/ProductionForm";

export const metadata = { title: "Produção de conteúdo" };

export default async function ProductionPage({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  await requireRole(rolesFor("producao"));
  const sp = await searchParams;
  const w = await loadWorkspace();
  const month = /^\d{4}-\d{2}$/.test(sp.mes ?? "") ? sp.mes : currentMonth();
  const team = w.profiles.filter((p) => p.role !== "cliente" && p.active);
  const canCreate = isManager(w.me.role) || w.me.role === "social";
  const creatable = w.clients.filter((c) => isManager(w.me.role) || c.social_media_id === w.me.id);
  const clientName = (id: string) => w.clients.find((c) => c.id === id)?.company_name ?? "";
  const nameOf = (id: string | null) => w.profiles.find((p) => p.id === id)?.full_name ?? "";
  const q = (sp.q ?? "").toLowerCase();
  const list = w.productions.filter((p) => p.month.startsWith(month) &&
    (!sp.etapa || String(p.current_stage) === sp.etapa) &&
    (!sp.cliente || p.client_id === sp.cliente) &&
    (!q || clientName(p.client_id).toLowerCase().includes(q)));
  const missing = w.clients.filter((c) => c.contract_status === "ativo" && !w.productions.some((p) => p.client_id === c.id && p.month.startsWith(month)));
  const monthLink = (m: string) => `/producao?${new URLSearchParams({ ...sp, mes: m })}`;

  return (
    <>
      <PageHeader title="Produção de conteúdo"
        subtitle="Planejamento, produção, edição, revisão e aprovação de cada cliente, mês a mês. Meta: tudo pronto para publicar em uma semana."
        actions={canCreate && creatable.length > 0 && (
          <Modal title="Nova produção mensal" trigger={<><Plus className="size-4" /> Nova produção</>} defaultOpen={!!sp.novo} closeHref={sp.novo ? "/producao" : undefined}>
            <ProductionForm clients={creatable} team={team} defaultClient={sp.novo} />
          </Modal>
        )} />

      <div className="mb-5 flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-1 rounded-xl border border-line bg-white p-0.5">
          <Link href={monthLink(addMonths(month, -1))} className="btn btn-sm text-ash" aria-label="Mês anterior">‹</Link>
          <span className="min-w-36 text-center text-sm font-medium text-wine-900">{fmtMonth(month)}</span>
          <Link href={monthLink(addMonths(month, 1))} className="btn btn-sm text-ash" aria-label="Próximo mês">›</Link>
        </div>
        <div className="flex flex-wrap gap-2">
          {[["", "Todas"], ...STAGES.map((s) => [String(s.n), `${s.n}. ${s.name}`]), ["6", STAGE_DONE_LABEL]].map(([v, l]) => (
            <Link key={v} href={`/producao?${new URLSearchParams({ ...sp, etapa: v })}`}
              className={cn("badge h-8 px-3 text-[13px]", (sp.etapa ?? "") === v ? "bg-wine-900 text-white" : "bg-white ring-1 ring-line")}>
              {l} · {w.productions.filter((p) => p.month.startsWith(month) && (!v || String(p.current_stage) === v)).length}
            </Link>
          ))}
        </div>
      </div>
      <FilterBar search="Cliente" />

      {missing.length > 0 && canCreate && (
        <div className="mb-5 flex flex-wrap items-center gap-2 rounded-xl border border-wine-100 bg-wine-50/60 px-4 py-3 text-sm">
          <span className="font-medium text-wine-900">{missing.length} {missing.length === 1 ? "cliente ativo ainda não tem" : "clientes ativos ainda não têm"} produção em {fmtMonth(month).toLowerCase()}:</span>
          {missing.slice(0, 6).map((c) => <Link key={c.id} href={`/producao?novo=${c.id}`} className="badge bg-white ring-1 ring-line hover:ring-wine-700">{c.company_name}</Link>)}
        </div>
      )}

      {list.length === 0 ? <Empty>Nenhuma produção neste mês{sp.etapa ? " nessa etapa" : ""}.</Empty> : (
        <ul className="grid gap-4 lg:grid-cols-2">
          {list.map((p) => {
            const st = stageOf(w, p);
            const late = productionLate(w, p);
            const owners = stageOwners(p, p.current_stage).filter(Boolean);
            return (
              <li key={p.id}>
                <Link href={`/producao/${p.id}`} className={cn("card card-pad flex flex-col gap-4 transition-colors hover:border-wine-100", late && "border-wine-700/40")}>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0"><div className="truncate text-[16px] font-semibold text-wine-900">{clientName(p.client_id)}</div><div className="text-sm text-ash">{fmtMonth(p.month)}</div></div>
                    {p.current_stage > 5 ? <Badge tone="ok">{STAGE_DONE_LABEL}</Badge> : late ? <Badge tone="late">Fora do prazo</Badge> : <DueBadge due={st?.due_on} />}
                  </div>
                  <StageDots current={p.current_stage} size="lg" />
                  <div className="flex items-center justify-between gap-3 text-sm">
                    <span className="truncate">{p.current_stage <= 5 ? `${p.current_stage}. ${STAGES[p.current_stage - 1].name}` : "Aprovado pelo cliente"}</span>
                    <span className="flex -space-x-2">{owners.map((o) => <Avatar key={o} name={nameOf(o)} size={26} className="ring-2 ring-white" />)}</span>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
