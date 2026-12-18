import Link from "next/link";
import { Plus } from "lucide-react";
import { loadWorkspace } from "@/lib/data";
import { requireRole } from "@/lib/session";
import { rolesFor } from "@/lib/nav";
import { deliveries, goalProgress, goalReached, memberStats, monthRange } from "@/lib/metrics";
import { METRIC_LABEL, ROLE_LABEL, isManager, type Goal } from "@/lib/types";
import { addMonths, currentMonth, fmtMonth } from "@/lib/utils";
import { Avatar, Badge, Empty, Kpi, PageHeader, Progress, Section } from "@/components/ui";
import { HBar } from "@/components/charts";
import { Modal } from "@/components/Modal";
import { ActionForm } from "@/components/ActionForm";
import { Field, Select } from "@/components/forms";
import { ConfirmSubmit } from "@/components/ConfirmSubmit";
import { deleteGoal, saveGoal } from "@/app/actions/admin";

export const metadata = { title: "Metas e desempenho" };

export default async function GoalsPage({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  await requireRole(rolesFor("metas"));
  const sp = await searchParams;
  const w = await loadWorkspace();
  const m = /^\d{4}-\d{2}$/.test(sp.mes ?? "") ? sp.mes : currentMonth();
  const mgr = isManager(w.me.role);
  const team = w.profiles.filter((p) => p.role !== "cliente" && p.active);
  const goals = w.goals.filter((g) => g.period.startsWith(m));
  const reached = goals.filter((g) => goalReached(w, g)).length;
  const del = deliveries(w, monthRange(m));
  const ranking = team.map((p) => ({ p, s: memberStats(w, p.id, m) })).sort((a, b) => b.s.delivered - a.s.delivered);
  const maxDel = Math.max(1, ...ranking.map((r) => r.s.delivered));
  const nameOf = (id: string | null) => w.profiles.find((p) => p.id === id)?.full_name ?? "";

  const form = (g?: Goal) => (
    <ActionForm action={saveGoal}>
      {g && <input type="hidden" name="id" value={g.id} />}
      <Field label="Nome da meta" name="title" defaultValue={g?.title} required placeholder="Ex.: 40 entregas no mês" />
      <div className="grid gap-4 sm:grid-cols-2">
        <Select label="Para quem" name="scope" defaultValue={g?.scope ?? "agencia"} options={[["agencia", "Agência inteira"], ["colaborador", "Um colaborador"]]} />
        <Select label="Colaborador" name="profile_id" defaultValue={g?.profile_id ?? ""} placeholder="—" options={team.map((p) => [p.id, `${p.full_name} · ${ROLE_LABEL[p.role]}`])} />
        <Select label="Indicador" name="metric" defaultValue={g?.metric ?? "entregas"} options={Object.entries(METRIC_LABEL)} className="sm:col-span-2" />
        <Field label="Alvo" name="target" type="number" min="0" step="any" defaultValue={g?.target ?? ""} required />
        <Field label="Mês" name="period" type="month" defaultValue={(g?.period ?? `${m}-01`).slice(0, 7)} required />
        <Field label="Valor atual (só para indicador manual)" name="current_value" type="number" step="any" defaultValue={g?.current_value ?? 0} className="sm:col-span-2" />
      </div>
    </ActionForm>
  );

  return (
    <>
      <PageHeader title="Metas e desempenho" subtitle={`${reached} de ${goals.length} metas alcançadas em ${fmtMonth(m).toLowerCase()}.`}
        actions={<>
          <div className="flex items-center gap-1 rounded-xl border border-line bg-white p-0.5">
            <Link href={`/metas?mes=${addMonths(m, -1)}`} className="btn btn-sm text-ash" aria-label="Mês anterior">‹</Link>
            <span className="min-w-32 text-center text-sm font-medium text-wine-900">{fmtMonth(m)}</span>
            <Link href={`/metas?mes=${addMonths(m, 1)}`} className="btn btn-sm text-ash" aria-label="Próximo mês">›</Link>
          </div>
          {mgr && <Modal title="Nova meta" trigger={<><Plus className="size-4" /> Nova meta</>}>{form()}</Modal>}
        </>} />

      <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-4">
        <Kpi label="Entregas no mês" value={del.n} />
        <Kpi label="No prazo" value={`${del.rate}%`} hint={`${del.onTime} de ${del.n}`} />
        <Kpi label="Produções aprovadas" value={w.productions.filter((p) => p.approved_at?.startsWith(m)).length} />
        <Kpi label="Metas alcançadas" value={`${reached}/${goals.length}`} />
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.2fr_1fr]">
        <Section title="Metas do mês">
          {goals.length === 0 ? <Empty>Nenhuma meta para {fmtMonth(m).toLowerCase()}.{mgr && " Crie a primeira em “Nova meta”."}</Empty> : (
            <ul className="flex flex-col gap-5">
              {goals.map((g) => {
                const v = goalProgress(w, g), ok = goalReached(w, g);
                return (
                  <li key={g.id}>
                    <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-medium">{g.title}</div>
                        <div className="text-xs text-ash">{g.scope === "colaborador" ? nameOf(g.profile_id) : "Agência"} · {METRIC_LABEL[g.metric]}</div>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="tabular-nums text-sm">{v}{g.metric === "no_prazo" ? "%" : ""} / {g.target}{g.metric === "no_prazo" ? "%" : ""}</span>
                        {ok && <Badge tone="ok">Alcançada</Badge>}
                        {mgr && (
                          <Modal title="Editar meta" trigger="Editar" triggerClassName="btn-ghost btn-sm">
                            {form(g)}
                            <form action={deleteGoal} className="mt-4 border-t border-line pt-4"><input type="hidden" name="id" value={g.id} /><ConfirmSubmit>Excluir meta</ConfirmSubmit></form>
                          </Modal>
                        )}
                      </div>
                    </div>
                    <Progress value={g.target ? (v / g.target) * 100 : 0} />
                  </li>
                );
              })}
            </ul>
          )}
        </Section>

        <Section title="Produtividade individual">
          {ranking.length === 0 ? <Empty>Sem equipe cadastrada.</Empty> : (
            <ul className="flex flex-col gap-4">
              {ranking.map(({ p, s }) => (
                <li key={p.id}>
                  <div className="mb-1.5 flex items-center gap-2"><Avatar name={p.full_name} size={22} /><span className="text-sm font-medium">{p.full_name}</span><span className="text-xs text-ash">{ROLE_LABEL[p.role]}</span><span className="ml-auto text-xs text-ash">{s.onTimeRate}% no prazo</span></div>
                  <HBar label="Entregas" value={s.delivered} max={maxDel} strong />
                </li>
              ))}
            </ul>
          )}
        </Section>
      </div>
    </>
  );
}
