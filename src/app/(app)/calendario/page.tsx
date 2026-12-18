import Link from "next/link";
import { Plus } from "lucide-react";
import { loadWorkspace } from "@/lib/data";
import { requireRole } from "@/lib/session";
import { rolesFor } from "@/lib/nav";
import { stageOf } from "@/lib/metrics";
import { EVENT_TYPES, STAGES, isStaff, type CalEvent } from "@/lib/types";
import { addDays, addMonths, cn, currentMonth, fmtDate, fmtMonth, parseDate, today, weekStart } from "@/lib/utils";
import { PageHeader, Empty } from "@/components/ui";
import { Modal } from "@/components/Modal";
import { ActionForm } from "@/components/ActionForm";
import { Field, Select, TextArea } from "@/components/forms";
import { ConfirmSubmit } from "@/components/ConfirmSubmit";
import { deleteEvent, saveEvent } from "@/app/actions/admin";

export const metadata = { title: "Calendário" };
type Item = { date: string; title: string; sub: string; href: string; kind: "demanda" | "etapa" | "evento" | "correcao"; late?: boolean; done?: boolean };
const KIND = { demanda: "bg-white ring-1 ring-line", etapa: "bg-wine-100 text-wine-900", evento: "bg-wine-900 text-white", correcao: "bg-[#f6e7dc] text-[#8a4b1f]" };
const KIND_LABEL = { demanda: "Demanda", etapa: "Etapa de produção", evento: "Evento", correcao: "Correção" };

export default async function CalendarPage({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const { supabase, profile } = await requireRole(rolesFor("calendario"));
  const sp = await searchParams;
  const w = await loadWorkspace();
  const m = /^\d{4}-\d{2}$/.test(sp.mes ?? "") ? sp.mes : currentMonth();
  const gridStart = weekStart(`${m}-01`);
  const days = Array.from({ length: 42 }, (_, i) => addDays(gridStart, i));
  const { data: ev } = await supabase.from("events").select("*").gte("date", days[0]).lte("date", days[41]).order("time");
  const events = (ev ?? []) as CalEvent[];
  const t = today();
  const clientName = (id: string | null) => w.clients.find((c) => c.id === id)?.company_name ?? "";
  const staff = isStaff(profile.role);

  const items: Item[] = [
    ...events.map((e) => ({ date: e.date, title: `${e.time ? e.time.slice(0, 5) + " " : ""}${e.title}`, sub: `${e.type}${e.client_id ? " · " + clientName(e.client_id) : ""}`, href: `/calendario?mes=${m}&evento=${e.id}`, kind: "evento" as const })),
    ...(staff ? w.demands.filter((d) => d.due_date && (!sp.minhas || d.assignee_id === profile.id)).map((d) => ({ date: d.due_date!, title: d.title, sub: clientName(d.client_id), href: `/demandas?abrir=${d.id}`, kind: "demanda" as const, late: d.status !== "concluida" && d.due_date! < t, done: d.status === "concluida" })) : []),
    ...w.productions.filter((p) => p.current_stage <= 5).map((p) => { const s = stageOf(w, p); return s?.due_on ? { date: s.due_on, title: `${clientName(p.client_id)}: ${STAGES[p.current_stage - 1].name}`, sub: fmtMonth(p.month), href: `/producao/${p.id}`, kind: "etapa" as const, late: s.due_on < t && p.current_stage < 5 } : null; }).filter(Boolean) as Item[],
    ...(staff ? w.corrections.filter((c) => c.due_date && c.status !== "resolvida").map((c) => ({ date: c.due_date!, title: c.description, sub: clientName(c.client_id), href: `/correcoes?abrir=${c.id}`, kind: "correcao" as const, late: c.due_date! < t })) : []),
  ];
  const byDay = (d: string) => items.filter((i) => i.date === d);
  const editing = sp.evento ? events.find((e) => e.id === sp.evento) : undefined;
  const upcoming = items.filter((i) => i.date >= t && !i.done).sort((a, b) => a.date.localeCompare(b.date)).slice(0, 30);

  const form = (e?: CalEvent) => (
    <ActionForm action={saveEvent}>
      {e && <input type="hidden" name="id" value={e.id} />}
      <Field label="Título" name="title" defaultValue={e?.title} required placeholder="Ex.: Gravação na loja" />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Data" name="date" type="date" defaultValue={e?.date ?? (m === currentMonth() ? t : `${m}-01`)} required />
        <Field label="Horário" name="time" type="time" defaultValue={e?.time?.slice(0, 5) ?? ""} />
        <Select label="Tipo" name="type" defaultValue={e?.type ?? "Gravação"} options={EVENT_TYPES.map((x) => [x, x])} />
        <Select label="Cliente" name="client_id" defaultValue={e?.client_id ?? ""} placeholder="Interno" options={w.clients.map((c) => [c.id, c.company_name])} />
        <Select label="Responsável" name="owner_id" defaultValue={e?.owner_id ?? profile.id} options={w.profiles.filter((p) => p.role !== "cliente").map((p) => [p.id, p.full_name || p.email])} className="sm:col-span-2" />
      </div>
      <TextArea label="Observações" name="notes" defaultValue={e?.notes ?? ""} rows={2} />
    </ActionForm>
  );

  return (
    <>
      <PageHeader title="Calendário" subtitle="Prazos de demandas, etapas de produção, correções, gravações e reuniões."
        actions={<>
          <div className="flex items-center gap-1 rounded-xl border border-line bg-white p-0.5">
            <Link href={`/calendario?mes=${addMonths(m, -1)}`} className="btn btn-sm text-ash" aria-label="Mês anterior">‹</Link>
            <span className="min-w-36 text-center text-sm font-medium text-wine-900">{fmtMonth(m)}</span>
            <Link href={`/calendario?mes=${addMonths(m, 1)}`} className="btn btn-sm text-ash" aria-label="Próximo mês">›</Link>
          </div>
          {m !== currentMonth() && <Link href="/calendario" className="btn-secondary">Hoje</Link>}
          {staff && <Link href={`/calendario?${new URLSearchParams({ mes: m, ...(sp.minhas ? {} : { minhas: "1" }) })}`} className={sp.minhas ? "btn-primary" : "btn-secondary"}>Só minhas</Link>}
          {staff && <Modal title="Novo evento" trigger={<><Plus className="size-4" /> Evento</>}>{form()}</Modal>}
        </>} />

      <div className="mb-4 flex flex-wrap gap-4 text-xs text-ash">
        {(Object.keys(KIND) as (keyof typeof KIND)[]).map((k) => <span key={k} className="flex items-center gap-1.5"><i className={cn("size-3 rounded", KIND[k])} />{KIND_LABEL[k]}</span>)}
        <span className="flex items-center gap-1.5"><i className="size-3 rounded bg-wine-700" />Atrasado</span>
      </div>

      <div className="card hidden overflow-hidden md:block">
        <div className="grid grid-cols-7 border-b border-line bg-nude/50 text-xs font-medium text-ash">
          {["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"].map((d) => <div key={d} className="px-3 py-2">{d}</div>)}
        </div>
        <div className="grid grid-cols-7">
          {days.map((d) => {
            const its = byDay(d);
            const out = !d.startsWith(m);
            return (
              <div key={d} className={cn("min-h-28 border-b border-r border-line/70 p-1.5 [&:nth-child(7n)]:border-r-0", out && "bg-canvas/70")}>
                <div className={cn("mb-1 grid size-6 place-items-center rounded-full text-xs", d === t ? "bg-wine-900 font-semibold text-white" : out ? "text-ash/50" : "text-ash")}>{parseDate(d).getDate()}</div>
                <div className="flex flex-col gap-1">
                  {its.slice(0, 4).map((i, k) => (
                    <Link key={k} href={i.href} scroll={false} title={`${i.title} · ${i.sub}`}
                      className={cn("truncate rounded px-1.5 py-0.5 text-[11px] leading-tight", i.late ? "bg-wine-700 text-white" : KIND[i.kind], i.done && "line-through opacity-60")}>{i.title}</Link>
                  ))}
                  {its.length > 4 && <span className="px-1 text-[11px] text-ash">+{its.length - 4}</span>}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Agenda no celular */}
      <div className="md:hidden">
        {upcoming.length === 0 ? <Empty>Nada agendado a partir de hoje.</Empty> : (
          <ul className="card divide-y divide-line">
            {upcoming.map((i, k) => (
              <li key={k}><Link href={i.href} className="flex items-center gap-3 px-4 py-3">
                <span className="w-14 shrink-0 text-xs font-medium text-wine-900">{fmtDate(i.date)}</span>
                <i className={cn("size-2.5 shrink-0 rounded-full", i.late ? "bg-wine-700" : i.kind === "evento" ? "bg-wine-900" : i.kind === "etapa" ? "bg-wine-100" : "bg-line")} />
                <span className="min-w-0 flex-1"><span className="block truncate text-sm">{i.title}</span><span className="text-xs text-ash">{i.sub}</span></span>
              </Link></li>
            ))}
          </ul>
        )}
      </div>

      {editing && (
        <Modal title={editing.title} defaultOpen closeHref={`/calendario?mes=${m}`}>
          {staff ? <>{form(editing)}<form action={deleteEvent} className="mt-4 border-t border-line pt-4"><input type="hidden" name="id" value={editing.id} /><ConfirmSubmit>Excluir evento</ConfirmSubmit></form></>
            : <div className="text-sm"><p>{fmtDate(editing.date, { weekday: "long", day: "2-digit", month: "long" })} {editing.time?.slice(0, 5)}</p><p className="mt-2 text-ash">{editing.notes}</p></div>}
        </Modal>
      )}
    </>
  );
}
