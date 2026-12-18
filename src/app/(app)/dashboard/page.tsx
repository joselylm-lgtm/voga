import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { loadWorkspace, type Workspace } from "@/lib/data";
import { agencyAlerts, clientHealth, deliveries, demandLate, goalProgress, goalReached, memberStats, openTasks, productionLate, stageOf } from "@/lib/metrics";
import { isManager, ROLE_LABEL, STAGES } from "@/lib/types";
import { addDays, currentMonth, fmtDate, fmtMonth, parseDate, today, weekStart } from "@/lib/utils";
import { Avatar, Badge, DueBadge, Empty, Kpi, PageHeader, Progress, Section, StageDots } from "@/components/ui";
import { DeliveryBars } from "@/components/charts";
import { requireRole } from "@/lib/session";
import { rolesFor } from "@/lib/nav";

export const metadata = { title: "Dashboard" };

function greeting() {
  const h = Number(new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", hour: "numeric", hour12: false }).format(new Date()));
  return h < 12 ? "Bom dia" : h < 18 ? "Boa tarde" : "Boa noite";
}
const first = (n: string) => n.split(" ")[0] || "";

export default async function DashboardPage() {
  await requireRole(rolesFor("dashboard"));
  const w = await loadWorkspace();
  return isManager(w.me.role) ? <CeoDashboard w={w} /> : <MemberDashboard w={w} />;
}

function weeks(n = 8) {
  const start = weekStart(today());
  return Array.from({ length: n }, (_, i) => {
    const from = addDays(start, -7 * (n - 1 - i));
    return { from, to: addDays(from, 6), label: fmtDate(from) };
  });
}

function CeoDashboard({ w }: { w: Workspace }) {
  const t = today(), m = currentMonth();
  const D = w.demands;
  const activeClients = w.clients.filter((c) => c.contract_status === "ativo" || c.contract_status === "onboarding");
  const team = w.profiles.filter((p) => p.role !== "cliente" && p.active);
  const late = D.filter(demandLate).length + w.productions.filter((p) => productionLate(w, p)).length;
  const all = deliveries(w);
  const pendingCorr = w.corrections.filter((c) => c.status !== "resolvida").length;
  const awaiting = w.productions.filter((p) => p.current_stage === 5).length + D.filter((d) => d.status === "aprovacao").length;
  const goalsM = w.goals.filter((g) => g.period.startsWith(m));
  const alerts = agencyAlerts(w);
  const chart = weeks().map((wk) => { const d = deliveries(w, wk); return { label: wk.label, total: d.n, onTime: d.onTime }; });
  const monthDel = deliveries(w, { from: `${m}-01`, to: `${m}-31` });

  const finding = late
    ? `${late} ${late === 1 ? "entrega está atrasada" : "entregas estão atrasadas"} e ${awaiting} ${awaiting === 1 ? "conteúdo aguarda" : "conteúdos aguardam"} aprovação.`
    : `Nenhuma entrega atrasada. ${monthDel.n} entregas em ${fmtMonth(m).toLowerCase()}, ${monthDel.rate}% no prazo.`;

  const kpis: [string, number | string, string?, boolean?, string?][] = [
    ["Clientes ativos", activeClients.length, undefined, false, "/clientes"],
    ["Colaboradores", team.length, undefined, false, "/equipe"],
    ["Demandas abertas", D.filter((d) => d.status === "aberta").length, undefined, false, "/demandas?status=aberta"],
    ["Em andamento", D.filter((d) => ["andamento", "revisao", "correcao", "aprovacao"].includes(d.status)).length, undefined, false, "/demandas?status=andamento"],
    ["Concluídas", D.filter((d) => d.status === "concluida").length, undefined, false, "/demandas?status=concluida"],
    ["Atrasadas", late, "Demandas e etapas", late > 0, "/demandas?atrasadas=1"],
    ["Entregas no prazo", `${all.rate}%`, `${all.onTime} de ${all.n}`],
    ["Correções pendentes", pendingCorr, undefined, pendingCorr > 0, "/correcoes"],
    ["Planejamentos em desenvolvimento", w.productions.filter((p) => p.current_stage === 1).length, undefined, false, "/producao?etapa=1"],
    ["Produções em andamento", w.productions.filter((p) => p.current_stage === 2 || p.current_stage === 3).length, undefined, false, "/producao"],
    ["Aguardando aprovação", awaiting, undefined, false, "/portal"],
    ["Metas alcançadas", `${goalsM.filter((g) => goalReached(w, g)).length}/${goalsM.length}`, fmtMonth(m), false, "/metas"],
  ];

  // Produção semanal (seg–sex)
  const ws = weekStart(t);
  const days = Array.from({ length: 5 }, (_, i) => addDays(ws, i));
  const tasksAll = [
    ...openTasks(w),
    ...D.filter((d) => d.status === "concluida" && d.due_date && d.due_date >= ws).map((d) => ({ kind: "Demanda" as const, title: d.title, clientId: d.client_id, due: d.due_date, owners: [d.assignee_id], href: `/demandas?abrir=${d.id}`, done: true })),
  ] as (ReturnType<typeof openTasks>[number] & { done?: boolean })[];
  const weekDone = tasksAll.filter((x) => x.done && x.due! <= addDays(ws, 6)).length;
  const weekTotal = tasksAll.filter((x) => x.due && x.due >= ws && x.due <= addDays(ws, 6)).length;

  const clientName = (id: string) => w.clients.find((c) => c.id === id)?.company_name ?? "";
  const nameOf = (id: string | null) => w.profiles.find((p) => p.id === id)?.full_name ?? "";

  return (
    <>
      <PageHeader title={`${greeting()}, ${first(w.me.full_name)}`} subtitle={finding} />

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-6">
        {kpis.map(([l, v, h, a, href]) => <Kpi key={l} label={l} value={v} hint={h} tone={a ? "alert" : undefined} href={href} />)}
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[1.4fr_1fr]">
        <Section title="Visão geral da operação" action={<span className="text-xs text-ash">Entregas por semana</span>}>
          <DeliveryBars data={chart} />
          <div className="mt-6 grid grid-cols-2 gap-4 border-t border-line pt-5 sm:grid-cols-4">
            {STAGES.map((s) => {
              const n = w.productions.filter((p) => p.current_stage === s.n).length;
              return (
                <div key={s.n} className={s.n === 5 ? "hidden sm:block" : ""}>
                  <div className="text-2xl font-semibold text-wine-900">{n}</div>
                  <div className="text-xs leading-snug text-ash">{s.n}. {s.name}</div>
                </div>
              );
            }).slice(0, 4)}
          </div>
        </Section>

        <Section title="Alertas da agência" action={<Badge tone={alerts[0].items.length ? "late" : "ok"}>{alerts.reduce((a, b) => a + b.items.length, 0)}</Badge>}>
          <div className="flex flex-col gap-4">
            {alerts.filter((a) => a.items.length).length === 0 && <Empty>Tudo em ordem por aqui.</Empty>}
            {alerts.filter((a) => a.items.length).map((a) => (
              <details key={a.title} className="group" open={a.title === "Tarefas atrasadas"}>
                <summary className="flex cursor-pointer list-none items-center justify-between rounded-lg py-1 text-sm font-medium text-ink">
                  {a.title}
                  <Badge tone={a.title === "Tarefas atrasadas" || a.title === "Cronogramas comprometidos" ? "late" : "wine"}>{a.items.length}</Badge>
                </summary>
                <ul className="mt-2 flex flex-col">
                  {a.items.slice(0, 5).map((it, i) => (
                    <li key={i}>
                      <Link href={it.href} className="flex items-center gap-3 rounded-lg px-2 py-2 text-sm hover:bg-nude">
                        <span className="w-16 shrink-0 text-xs text-ash">{it.kind}</span>
                        <span className="min-w-0 flex-1 truncate">{it.title}<span className="text-ash"> · {clientName(it.clientId)}</span></span>
                        {it.due && <DueBadge due={it.due} />}
                      </Link>
                    </li>
                  ))}
                  {a.items.length > 5 && <li className="px-2 pt-1 text-xs text-ash">+ {a.items.length - 5} outros</li>}
                </ul>
              </details>
            ))}
          </div>
        </Section>
      </div>

      <Section title="Desempenho da equipe" className="mt-6" action={<Link href="/equipe" className="btn-ghost btn-sm">Ver equipe <ArrowUpRight className="size-3.5" /></Link>}>
        {team.length === 0 ? <Empty>Convide sua equipe em <Link className="text-wine-800 underline" href="/equipe">Equipe</Link>.</Empty> : (
          <div className="-mx-2 overflow-x-auto">
            <table className="table min-w-[640px]">
              <thead><tr><th>Colaborador</th><th>Em aberto</th><th>Atrasadas</th><th>Entregas no mês</th><th className="w-[22%]">No prazo</th><th>Meta do mês</th></tr></thead>
              <tbody>
                {team.map((p) => {
                  const s = memberStats(w, p.id);
                  const g = w.goals.find((x) => x.scope === "colaborador" && x.profile_id === p.id && x.period.startsWith(m));
                  return (
                    <tr key={p.id}>
                      <td><div className="flex items-center gap-3"><Avatar name={p.full_name} /><div><div className="font-medium">{p.full_name || p.email}</div><div className="text-xs text-ash">{ROLE_LABEL[p.role]}</div></div></div></td>
                      <td className="tabular-nums">{s.open}</td>
                      <td>{s.late ? <Badge tone="late">{s.late}</Badge> : <span className="text-ash">0</span>}</td>
                      <td className="tabular-nums">{s.delivered}</td>
                      <td><div className="flex items-center gap-2"><Progress value={s.onTimeRate} /><span className="w-10 text-right text-xs tabular-nums text-ash">{s.onTimeRate}%</span></div></td>
                      <td className="text-sm">{g ? <span className={goalReached(w, g) ? "font-medium text-[#2f5b3a]" : "text-ash"}>{goalProgress(w, g)} / {g.target}</span> : <span className="text-ash">—</span>}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Section>

      <div className="mt-6 grid gap-6 xl:grid-cols-[1fr_1fr]">
        <Section title="Clientes" action={<Link href="/clientes" className="btn-ghost btn-sm">Todos <ArrowUpRight className="size-3.5" /></Link>}>
          {activeClients.length === 0 ? <Empty>Nenhum cliente ativo. <Link className="text-wine-800 underline" href="/clientes/novo">Cadastrar cliente</Link></Empty> : (
            <ul className="divide-y divide-line">
              {activeClients.slice(0, 8).map((c) => {
                const h = clientHealth(w, c.id);
                return (
                  <li key={c.id}>
                    <Link href={`/clientes/${c.id}`} className="flex items-center gap-3 py-3 hover:opacity-80">
                      <Avatar name={c.company_name} size={36} />
                      <div className="min-w-0 flex-1">
                        <div className="truncate font-medium">{c.company_name}</div>
                        <div className="truncate text-xs text-ash">{nameOf(c.social_media_id) || "Sem social media"} · {h.open} em aberto</div>
                      </div>
                      <div className="hidden sm:block">{h.prod ? <StageDots current={h.prod.current_stage} /> : <span className="text-xs text-ash">Sem produção</span>}</div>
                      <Badge tone={h.tone}>{h.label}</Badge>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </Section>

        <Section title="Produção semanal" action={<span className="text-xs text-ash">{weekDone} de {weekTotal} entregues</span>}>
          <Progress value={weekTotal ? (weekDone / weekTotal) * 100 : 0} className="mb-5" />
          <div className="grid grid-cols-5 gap-2">
            {days.map((d) => {
              const items = tasksAll.filter((x) => x.due === d);
              return (
                <div key={d} className={`min-w-0 rounded-xl p-2 ${d === t ? "bg-wine-50 ring-1 ring-wine-100" : "bg-nude/60"}`}>
                  <div className="mb-2 text-[11px] font-medium capitalize text-ash">{parseDate(d).toLocaleDateString("pt-BR", { weekday: "short" }).replace(".", "")} {d.slice(8)}</div>
                  <div className="flex flex-col gap-1">
                    {items.slice(0, 5).map((x, i) => (
                      <Link key={i} href={x.href} title={`${x.title} · ${clientName(x.clientId)}`}
                        className={`truncate rounded-md px-1.5 py-1 text-[11px] ${x.done ? "bg-white text-ash line-through" : d < t ? "bg-wine-700 text-white" : "bg-white text-ink"}`}>
                        {clientName(x.clientId) || x.title}
                      </Link>
                    ))}
                    {items.length > 5 && <span className="text-[11px] text-ash">+{items.length - 5}</span>}
                  </div>
                </div>
              );
            })}
          </div>
        </Section>
      </div>
    </>
  );
}

function MemberDashboard({ w }: { w: Workspace }) {
  const s = memberStats(w, w.me.id);
  const m = currentMonth();
  const goals = w.goals.filter((g) => g.period.startsWith(m) && (g.scope === "agencia" || g.profile_id === w.me.id));
  const clientName = (id: string) => w.clients.find((c) => c.id === id)?.company_name ?? "";
  const myProds = w.productions.filter((p) => p.current_stage <= 5);
  return (
    <>
      <PageHeader title={`${greeting()}, ${first(w.me.full_name)}`}
        subtitle={s.late ? `Você tem ${s.late} ${s.late === 1 ? "tarefa atrasada" : "tarefas atrasadas"}. Comece por ${s.late === 1 ? "ela" : "elas"}.` : `${s.open} tarefas em aberto, nenhuma atrasada.`} />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Kpi label="Em aberto" value={s.open} />
        <Kpi label="Atrasadas" value={s.late} tone={s.late ? "alert" : undefined} />
        <Kpi label="Vencem em 2 dias" value={s.dueSoon} />
        <Kpi label="Entregas no mês" value={s.delivered} hint={`${s.onTimeRate}% no prazo`} />
      </div>
      <div className="mt-6 grid gap-6 xl:grid-cols-[1.4fr_1fr]">
        <Section title="Minhas tarefas">
          {s.tasks.length === 0 ? <Empty>Nenhuma tarefa atribuída a você.</Empty> : (
            <ul className="divide-y divide-line">
              {s.tasks.map((x, i) => (
                <li key={i}>
                  <Link href={x.href} className="flex items-center gap-3 py-3 hover:opacity-80">
                    <span className="w-16 shrink-0 text-xs text-ash">{x.kind}</span>
                    <span className="min-w-0 flex-1"><span className="block truncate font-medium">{x.title}</span><span className="text-xs text-ash">{clientName(x.clientId)}</span></span>
                    <DueBadge due={x.due} />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Section>
        <div className="flex flex-col gap-6">
          <Section title="Produções em que participo">
            {myProds.length === 0 ? <Empty>Nenhuma produção ativa.</Empty> : (
              <ul className="flex flex-col gap-3">
                {myProds.map((p) => (
                  <li key={p.id}>
                    <Link href={`/producao/${p.id}`} className="block rounded-xl border border-line p-3 hover:bg-nude/50">
                      <div className="flex items-center justify-between gap-2"><span className="truncate font-medium">{clientName(p.client_id)}</span><span className="text-xs text-ash">{fmtMonth(p.month)}</span></div>
                      <div className="mt-2 flex items-center justify-between gap-2"><StageDots current={p.current_stage} /><DueBadge due={stageOf(w, p)?.due_on} /></div>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Section>
          <Section title="Metas do mês">
            {goals.length === 0 ? <Empty>Nenhuma meta definida para {fmtMonth(m).toLowerCase()}.</Empty> : (
              <ul className="flex flex-col gap-4">
                {goals.map((g) => {
                  const v = goalProgress(w, g);
                  return (
                    <li key={g.id}>
                      <div className="mb-1.5 flex justify-between gap-2 text-sm"><span>{g.title}</span><span className="tabular-nums text-ash">{v} / {g.target}</span></div>
                      <Progress value={g.target ? (v / g.target) * 100 : 0} />
                    </li>
                  );
                })}
              </ul>
            )}
          </Section>
        </div>
      </div>
    </>
  );
}
