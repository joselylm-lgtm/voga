import Link from "next/link";
import { loadWorkspace } from "@/lib/data";
import { requireRole } from "@/lib/session";
import { rolesFor } from "@/lib/nav";
import { deliveries, demandLate, memberStats, monthRange } from "@/lib/metrics";
import { ROLE_LABEL } from "@/lib/types";
import { addMonths, currentMonth, fmtMonth, pct } from "@/lib/utils";
import { Kpi, PageHeader, Progress, Section, Empty } from "@/components/ui";
import { HBar } from "@/components/charts";
import { CopyButton, DownloadCsv } from "@/components/CopyButton";

export const metadata = { title: "Relatórios" };
const csv = (rows: (string | number)[][]) => rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(";")).join("\n");

export default async function ReportsPage({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  await requireRole(rolesFor("relatorios"));
  const sp = await searchParams;
  const w = await loadWorkspace();
  const m = /^\d{4}-\d{2}$/.test(sp.mes ?? "") ? sp.mes : currentMonth();
  const r = monthRange(m);
  const inM = (d?: string | null) => !!d && d >= r.from && d <= r.to;
  const total = deliveries(w, r);

  const perClient = w.clients.map((c) => {
    const dem = w.demands.filter((d) => d.client_id === c.id);
    const done = dem.filter((d) => d.status === "concluida" && inM(d.completed_on));
    const onTime = done.filter((d) => !d.due_date || d.completed_on! <= d.due_date);
    const corr = w.corrections.filter((x) => x.client_id === c.id && inM(x.created_at.slice(0, 10)));
    const prod = w.productions.find((p) => p.client_id === c.id && p.month.startsWith(m));
    return { c, created: dem.filter((d) => inM(d.created_at.slice(0, 10))).length, done: done.length, onTime: pct(onTime.length, done.length), corr: corr.length, fromClient: corr.filter((x) => x.origin === "cliente").length, late: dem.filter(demandLate).length, prod };
  }).filter((x) => x.created || x.done || x.corr || x.prod || x.c.contract_status === "ativo");

  const perMember = w.profiles.filter((p) => p.role !== "cliente").map((p) => ({ p, s: memberStats(w, p.id, m), corr: w.corrections.filter((x) => x.assignee_id === p.id && inM(x.created_at.slice(0, 10))).length }));
  const maxDone = Math.max(1, ...perClient.map((x) => x.done));
  const corrMonth = w.corrections.filter((x) => inM(x.created_at.slice(0, 10)));
  const approved = w.productions.filter((p) => p.approved_at && inM(p.approved_at.slice(0, 10)));

  const clientCsv = csv([["Cliente", "Demandas criadas", "Entregues", "% no prazo", "Correções", "Correções do cliente", "Atrasadas hoje", "Produção do mês"],
    ...perClient.map((x) => [x.c.company_name, x.created, x.done, x.onTime, x.corr, x.fromClient, x.late, x.prod ? (x.prod.current_stage > 5 ? "Aprovada" : `Etapa ${x.prod.current_stage}`) : "Sem produção"])]);
  const memberCsv = csv([["Colaborador", "Cargo", "Entregas", "% no prazo", "Em aberto", "Atrasadas", "Correções recebidas"],
    ...perMember.map(({ p, s, corr }) => [p.full_name, ROLE_LABEL[p.role], s.delivered, s.onTimeRate, s.open, s.late, corr])]);

  return (
    <>
      <PageHeader title="Relatórios" subtitle={`${fmtMonth(m)}: ${total.n} entregas, ${total.rate}% no prazo, ${corrMonth.length} correções.`}
        actions={
          <div className="flex items-center gap-1 rounded-xl border border-line bg-white p-0.5">
            <Link href={`/relatorios?mes=${addMonths(m, -1)}`} className="btn btn-sm text-ash" aria-label="Mês anterior">‹</Link>
            <span className="min-w-36 text-center text-sm font-medium text-wine-900">{fmtMonth(m)}</span>
            <Link href={`/relatorios?mes=${addMonths(m, 1)}`} className="btn btn-sm text-ash" aria-label="Próximo mês">›</Link>
          </div>} />
      <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-5">
        <Kpi label="Entregas" value={total.n} />
        <Kpi label="No prazo" value={`${total.rate}%`} />
        <Kpi label="Correções abertas no mês" value={corrMonth.length} hint={`${corrMonth.filter((x) => x.origin === "cliente").length} pedidas pelo cliente`} />
        <Kpi label="Produções aprovadas" value={approved.length} />
        <Kpi label="Retrabalho" value={`${pct(corrMonth.length, total.n)}%`} hint="Correções por entrega" />
      </div>

      <Section title="Por cliente" action={<div className="flex gap-2"><CopyButton text={clientCsv} /><DownloadCsv text={clientCsv} filename={`voga-clientes-${m}.csv`} /></div>}>
        {perClient.length === 0 ? <Empty>Sem dados neste mês.</Empty> : (
          <div className="-mx-2 overflow-x-auto">
            <table className="table min-w-[760px]">
              <thead><tr><th>Cliente</th><th className="w-[26%]">Entregues</th><th>No prazo</th><th>Correções</th><th>Do cliente</th><th>Atrasadas</th><th>Produção</th></tr></thead>
              <tbody>{perClient.map((x) => (
                <tr key={x.c.id}>
                  <td><Link href={`/clientes/${x.c.id}`} className="font-medium hover:text-wine-800">{x.c.company_name}</Link></td>
                  <td><HBar label="" value={x.done} max={maxDone} strong /></td>
                  <td className="tabular-nums">{x.done ? `${x.onTime}%` : "—"}</td>
                  <td className="tabular-nums">{x.corr}</td>
                  <td className="tabular-nums">{x.fromClient}</td>
                  <td className={x.late ? "font-medium text-wine-700" : "text-ash"}>{x.late}</td>
                  <td className="text-sm">{x.prod ? (x.prod.current_stage > 5 ? "Aprovada" : `Etapa ${x.prod.current_stage} de 5`) : <span className="text-ash">Sem produção</span>}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        )}
      </Section>

      <Section title="Por colaborador" className="mt-6" action={<div className="flex gap-2"><CopyButton text={memberCsv} /><DownloadCsv text={memberCsv} filename={`voga-equipe-${m}.csv`} /></div>}>
        <div className="-mx-2 overflow-x-auto">
          <table className="table min-w-[680px]">
            <thead><tr><th>Colaborador</th><th>Entregas</th><th className="w-[24%]">No prazo</th><th>Em aberto</th><th>Atrasadas</th><th>Correções recebidas</th></tr></thead>
            <tbody>{perMember.map(({ p, s, corr }) => (
              <tr key={p.id}>
                <td><div className="font-medium">{p.full_name}</div><div className="text-xs text-ash">{ROLE_LABEL[p.role]}</div></td>
                <td className="tabular-nums">{s.delivered}</td>
                <td><div className="flex items-center gap-2"><Progress value={s.onTimeRate} /><span className="w-10 text-right text-xs text-ash">{s.onTimeRate}%</span></div></td>
                <td className="tabular-nums">{s.open}</td>
                <td className={s.late ? "font-medium text-wine-700" : "text-ash"}>{s.late}</td>
                <td className="tabular-nums">{corr}</td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      </Section>
    </>
  );
}
