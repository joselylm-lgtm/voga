import type { Workspace } from "@/lib/data";
import { STAGES, type Goal, type Production, type Stage } from "@/lib/types";
import { addDays, currentMonth, fmtMonth, pct, today } from "@/lib/utils";

export type Task = {
  kind: "Demanda" | "Etapa" | "Correção";
  title: string;
  clientId: string;
  due: string | null;
  owners: (string | null)[];
  href: string;
};

export const stageOf = (w: Workspace, p: Production, n = p.current_stage): Stage | undefined =>
  w.stages.find((s) => s.production_id === p.id && s.stage === n);

export function stageOwners(p: Production, n: number): (string | null)[] {
  if (n === 1 || n === 4) return [p.social_id];
  if (n === 2) return [p.designer_id, p.videomaker_id];
  if (n === 3) return [p.editor_id];
  return [];
}

export const demandLate = (d: { status: string; due_date: string | null }) =>
  d.status !== "concluida" && !!d.due_date && d.due_date < today();

export function productionLate(w: Workspace, p: Production) {
  if (p.current_stage > 4) return false;
  const s = stageOf(w, p);
  return !!s?.due_on && s.due_on < today();
}

/** Tarefas abertas: demandas, etapas em andamento e correções. */
export function openTasks(w: Workspace): Task[] {
  const out: Task[] = [];
  for (const d of w.demands)
    if (d.status !== "concluida")
      out.push({ kind: "Demanda", title: d.title, clientId: d.client_id, due: d.due_date, owners: [d.assignee_id], href: `/demandas?abrir=${d.id}` });
  for (const p of w.productions) {
    if (p.current_stage > 4) continue;
    const s = stageOf(w, p);
    out.push({
      kind: "Etapa", title: `${STAGES[p.current_stage - 1].name} · ${fmtMonth(p.month)}`, clientId: p.client_id,
      due: s?.due_on ?? null, owners: stageOwners(p, p.current_stage), href: `/producao/${p.id}`,
    });
  }
  for (const c of w.corrections)
    if (c.status !== "resolvida")
      out.push({ kind: "Correção", title: c.description, clientId: c.client_id, due: c.due_date, owners: [c.assignee_id], href: `/correcoes?abrir=${c.id}` });
  return out.sort((a, b) => (a.due ?? "9999").localeCompare(b.due ?? "9999"));
}

/** Entregas concluídas (demandas + etapas de produção) num período. */
export function deliveries(w: Workspace, opts: { from?: string; to?: string; profileId?: string } = {}) {
  const inRange = (d: string) => (!opts.from || d >= opts.from) && (!opts.to || d <= opts.to);
  let n = 0, onTime = 0;
  for (const d of w.demands) {
    if (d.status !== "concluida" || !d.completed_on || !inRange(d.completed_on)) continue;
    if (opts.profileId && d.assignee_id !== opts.profileId) continue;
    n++; if (!d.due_date || d.completed_on <= d.due_date) onTime++;
  }
  for (const s of w.stages) {
    if (s.stage > 4 || !s.completed_on || !inRange(s.completed_on)) continue;
    const p = w.productions.find((x) => x.id === s.production_id);
    if (!p) continue;
    if (opts.profileId && !stageOwners(p, s.stage).includes(opts.profileId)) continue;
    n++; if (!s.due_on || s.completed_on <= s.due_on) onTime++;
  }
  return { n, onTime, rate: pct(onTime, n) };
}

export const monthRange = (m: string) => ({ from: `${m}-01`, to: `${m}-31` });

export function memberStats(w: Workspace, profileId: string, month = currentMonth()) {
  const tasks = openTasks(w).filter((t) => t.owners.includes(profileId));
  const t = today();
  const del = deliveries(w, { ...monthRange(month), profileId });
  return {
    open: tasks.length,
    late: tasks.filter((x) => x.due && x.due < t).length,
    dueSoon: tasks.filter((x) => x.due && x.due >= t && x.due <= addDays(t, 2)).length,
    delivered: del.n,
    onTimeRate: del.rate,
    tasks,
  };
}

export function goalProgress(w: Workspace, g: Goal): number {
  const m = g.period.slice(0, 7);
  if (g.metric === "manual") return Number(g.current_value || 0);
  if (g.metric === "producoes")
    return w.productions.filter((p) => p.approved_at && p.approved_at.slice(0, 7) === m && (!g.profile_id || p.social_id === g.profile_id)).length;
  const d = deliveries(w, { ...monthRange(m), profileId: g.scope === "colaborador" ? g.profile_id ?? undefined : undefined });
  return g.metric === "no_prazo" ? d.rate : d.n;
}
export const goalReached = (w: Workspace, g: Goal) => Number(g.target) > 0 && goalProgress(w, g) >= Number(g.target);

export type Alert = { title: string; items: Task[] };
export function agencyAlerts(w: Workspace): Alert[] {
  const t = today(), soon = addDays(t, 2), m = currentMonth();
  const tasks = openTasks(w);
  const name = (id: string) => w.clients.find((c) => c.id === id)?.company_name ?? "";
  return [
    { title: "Tarefas atrasadas", items: tasks.filter((x) => x.due && x.due < t) },
    { title: "Vencem em até 2 dias", items: tasks.filter((x) => x.due && x.due >= t && x.due <= soon) },
    {
      title: "Clientes sem planejamento do mês",
      items: w.clients
        .filter((c) => c.contract_status === "ativo" && !w.productions.some((p) => p.client_id === c.id && p.month.startsWith(m)))
        .map((c) => ({ kind: "Etapa" as const, title: `${c.company_name} ainda não tem produção de ${fmtMonth(m)}`, clientId: c.id, due: null, owners: [], href: `/producao?novo=${c.id}` })),
    },
    { title: "Demandas sem responsável", items: tasks.filter((x) => x.kind === "Demanda" && !x.owners[0]) },
    { title: "Correções pendentes", items: tasks.filter((x) => x.kind === "Correção") },
    {
      title: "Conteúdos aguardando aprovação",
      items: [
        ...w.productions.filter((p) => p.current_stage === 5).map((p) => ({ kind: "Etapa" as const, title: `Conteúdo de ${fmtMonth(p.month)} · ${name(p.client_id)}`, clientId: p.client_id, due: stageOf(w, p)?.due_on ?? null, owners: [], href: `/producao/${p.id}` })),
        ...w.demands.filter((d) => d.status === "aprovacao").map((d) => ({ kind: "Demanda" as const, title: d.title, clientId: d.client_id, due: d.due_date, owners: [d.assignee_id], href: `/demandas?abrir=${d.id}` })),
      ],
    },
    {
      title: "Cronogramas comprometidos",
      items: w.productions.filter((p) => productionLate(w, p)).map((p) => ({ kind: "Etapa" as const, title: `${name(p.client_id)} · etapa ${p.current_stage} fora do prazo`, clientId: p.client_id, due: stageOf(w, p)?.due_on ?? null, owners: stageOwners(p, p.current_stage), href: `/producao/${p.id}` })),
    },
  ];
}

/** Situação de um cliente: em dia, atenção ou crítico */
export function clientHealth(w: Workspace, clientId: string) {
  const tasks = openTasks(w).filter((x) => x.clientId === clientId);
  const late = tasks.filter((x) => x.due && x.due < today()).length;
  const prod = w.productions.find((p) => p.client_id === clientId && p.month.startsWith(currentMonth()));
  const tone: "ok" | "warn" | "late" = late >= 2 ? "late" : late === 1 || !prod ? "warn" : "ok";
  const label = tone === "late" ? "Crítico" : tone === "warn" ? "Atenção" : "Em dia";
  return { open: tasks.length, late, prod, tone, label };
}
