import Link from "next/link";
import { LayoutList, Columns3, Plus } from "lucide-react";
import { loadWorkspace, type Workspace } from "@/lib/data";
import { requireRole } from "@/lib/session";
import { rolesFor } from "@/lib/nav";
import { demandLate } from "@/lib/metrics";
import {
  DEMAND_STATUS_LABEL, PRIORITY_LABEL, TYPE_LABEL, isManager,
  type ClientFile, type Demand, type DemandStatus,
} from "@/lib/types";
import { cn, fmtDate, fmtDateTime } from "@/lib/utils";
import { Avatar, Badge, DemandStatusBadge, DueBadge, Empty, PageHeader } from "@/components/ui";
import { FilterBar } from "@/components/FilterBar";
import { Modal } from "@/components/Modal";
import { DemandForm } from "@/components/DemandForm";
import { ActionForm } from "@/components/ActionForm";
import { TextArea } from "@/components/forms";
import { FileUploader } from "@/components/FileUploader";
import { FileList } from "@/components/FileList";
import { ConfirmSubmit } from "@/components/ConfirmSubmit";
import { addComment, deleteDemand, reviewDemand, setDemandStatus } from "@/app/actions/work";
import { StatusSelect } from "@/components/StatusSelect";

export const metadata = { title: "Demandas" };
const ORDER: DemandStatus[] = ["aberta", "andamento", "revisao", "correcao", "aprovacao", "concluida"];
const PRIO_TONE = { baixa: "mute", media: "neutral", alta: "wine", urgente: "late" } as const;

export default async function DemandsPage({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  await requireRole(rolesFor("demandas"));
  const sp = await searchParams;
  const w = await loadWorkspace();
  const q = (sp.q ?? "").toLowerCase();
  const view = sp.ver === "quadro" ? "quadro" : "lista";
  const team = w.profiles.filter((p) => p.role !== "cliente" && p.active);
  const clientName = (id: string) => w.clients.find((c) => c.id === id)?.company_name ?? "";
  const nameOf = (id: string | null) => w.profiles.find((p) => p.id === id)?.full_name ?? "";

  const list = w.demands.filter((d) =>
    (!q || d.title.toLowerCase().includes(q) || clientName(d.client_id).toLowerCase().includes(q)) &&
    (!sp.cliente || d.client_id === sp.cliente) &&
    (!sp.responsavel || (sp.responsavel === "nenhum" ? !d.assignee_id : d.assignee_id === sp.responsavel)) &&
    (!sp.status || (sp.status === "andamento" ? ["andamento", "revisao", "correcao", "aprovacao"].includes(d.status) : d.status === sp.status)) &&
    (!sp.tipo || d.type === sp.tipo) &&
    (!sp.atrasadas || demandLate(d)) &&
    (!sp.minhas || d.assignee_id === w.me.id));
  const open = sp.abrir ? w.demands.find((d) => d.id === sp.abrir) : undefined;
  const keep = new URLSearchParams(Object.entries(sp).filter(([k]) => k !== "abrir")).toString();
  const hrefOpen = (id: string) => `/demandas?${keep ? keep + "&" : ""}abrir=${id}`;
  const viewHref = (v: string) => `/demandas?${new URLSearchParams({ ...Object.fromEntries(Object.entries(sp).filter(([k]) => k !== "abrir")), ver: v })}`;

  return (
    <>
      <PageHeader title="Demandas" subtitle={`${w.demands.filter((d) => d.status !== "concluida").length} em aberto · ${w.demands.filter(demandLate).length} atrasadas`}
        actions={<>
          <div className="flex rounded-xl border border-line bg-white p-0.5">
            <Link href={viewHref("lista")} className={cn("btn btn-sm", view === "lista" ? "bg-nude text-wine-900" : "text-ash")} aria-label="Lista"><LayoutList className="size-4" /> Lista</Link>
            <Link href={viewHref("quadro")} className={cn("btn btn-sm", view === "quadro" ? "bg-nude text-wine-900" : "text-ash")} aria-label="Quadro"><Columns3 className="size-4" /> Quadro</Link>
          </div>
          {w.clients.length > 0 && (
            <Modal title="Nova demanda" trigger={<><Plus className="size-4" /> Nova demanda</>}>
              <DemandForm clients={w.clients} team={team} defaultClient={sp.cliente} />
            </Modal>
          )}
        </>} />

      <FilterBar search="Título ou cliente"
        selects={[
          { name: "cliente", label: "Todos os clientes", options: w.clients.map((c) => [c.id, c.company_name]) },
          { name: "responsavel", label: "Todos os responsáveis", options: [["nenhum", "Sem responsável"], ...team.map((p) => [p.id, p.full_name] as [string, string])] },
          { name: "status", label: "Todos os status", options: Object.entries(DEMAND_STATUS_LABEL) },
          { name: "tipo", label: "Todos os tipos", options: Object.entries(TYPE_LABEL) },
        ]}
        toggles={[{ name: "atrasadas", label: "Atrasadas" }, { name: "minhas", label: "Minhas" }]} />

      {list.length === 0 ? <Empty>{w.demands.length ? "Nenhuma demanda com esses filtros." : w.clients.length ? "Nenhuma demanda ainda. Crie a primeira." : "Cadastre um cliente antes de criar demandas."}</Empty>
        : view === "lista" ? (
          <div className="card overflow-x-auto">
            <table className="table min-w-[860px]">
              <thead><tr><th className="pl-5">Demanda</th><th>Cliente</th><th>Tipo</th><th>Responsável</th><th>Prazo</th><th>Prioridade</th><th>Status</th></tr></thead>
              <tbody>
                {list.map((d) => (
                  <tr key={d.id} className="hover:bg-nude/40">
                    <td className="pl-5"><Link href={hrefOpen(d.id)} scroll={false} className="font-medium hover:text-wine-800">{d.title}</Link></td>
                    <td className="text-ash">{clientName(d.client_id)}</td>
                    <td className="text-ash">{TYPE_LABEL[d.type]}</td>
                    <td>{d.assignee_id ? <span className="flex items-center gap-2"><Avatar name={nameOf(d.assignee_id)} size={24} />{nameOf(d.assignee_id)}</span> : <Badge tone="warn">Sem responsável</Badge>}</td>
                    <td><DueBadge due={d.due_date} done={d.status === "concluida"} /></td>
                    <td><Badge tone={PRIO_TONE[d.priority]}>{PRIORITY_LABEL[d.priority]}</Badge></td>
                    <td><StatusSelect id={d.id} status={d.status} action={setDemandStatus} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="-mx-4 flex snap-x gap-4 overflow-x-auto px-4 pb-4 sm:mx-0 sm:px-0">
            {ORDER.map((s) => {
              const col = list.filter((d) => d.status === s);
              return (
                <div key={s} className="w-[280px] shrink-0 snap-start rounded-2xl bg-nude/60 p-3">
                  <div className="mb-3 flex items-center justify-between px-1"><span className="text-sm font-semibold text-wine-900">{DEMAND_STATUS_LABEL[s]}</span><span className="text-xs text-ash">{col.length}</span></div>
                  <div className="flex flex-col gap-2">
                    {col.map((d) => (
                      <Link key={d.id} href={hrefOpen(d.id)} scroll={false} className={cn("rounded-xl border bg-white p-3 hover:border-wine-100", demandLate(d) ? "border-wine-700/40" : "border-line")}>
                        <div className="text-xs text-ash">{clientName(d.client_id)} · {TYPE_LABEL[d.type]}</div>
                        <div className="mt-1 text-sm font-medium leading-snug">{d.title}</div>
                        <div className="mt-3 flex items-center justify-between gap-2">
                          {d.assignee_id ? <Avatar name={nameOf(d.assignee_id)} size={22} /> : <span className="text-xs text-ash">Sem responsável</span>}
                          <DueBadge due={d.due_date} done={d.status === "concluida"} />
                        </div>
                      </Link>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}

      {open && <DemandDetail w={w} d={open} closeHref={`/demandas${keep ? "?" + keep : ""}`} />}
    </>
  );
}

async function DemandDetail({ w, d, closeHref }: { w: Workspace; d: Demand; closeHref: string }) {
  const { createClient } = await import("@/lib/supabase/server");
  const supabase = await createClient();
  const [{ data: comments }, { data: files }] = await Promise.all([
    supabase.from("demand_comments").select("*").eq("demand_id", d.id).order("created_at"),
    supabase.from("client_files").select("*").eq("demand_id", d.id).order("created_at", { ascending: false }),
  ]);
  const team = w.profiles.filter((p) => p.role !== "cliente" && p.active);
  const nameOf = (id: string | null) => w.profiles.find((p) => p.id === id)?.full_name ?? "—";
  const client = w.clients.find((c) => c.id === d.client_id);
  const mgr = isManager(w.me.role);
  const corrections = w.corrections.filter((c) => c.demand_id === d.id);
  return (
    <Modal title={d.title} defaultOpen closeHref={closeHref} wide>
      <div className="flex flex-col gap-6">
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <DemandStatusBadge status={d.status} /><DueBadge due={d.due_date} done={d.status === "concluida"} />
          <Badge tone="mute">{TYPE_LABEL[d.type]}</Badge><Badge tone={PRIO_TONE[d.priority]}>Prioridade {PRIORITY_LABEL[d.priority].toLowerCase()}</Badge>
        </div>
        <dl className="grid grid-cols-2 gap-4 text-sm sm:grid-cols-4">
          <div><dt className="label">Cliente</dt><dd className="mt-1"><Link className="hover:text-wine-800" href={`/clientes/${d.client_id}`}>{client?.company_name}</Link></dd></div>
          <div><dt className="label">Responsável</dt><dd className="mt-1">{nameOf(d.assignee_id)}</dd></div>
          <div><dt className="label">Prazo</dt><dd className="mt-1">{fmtDate(d.due_date, { day: "2-digit", month: "long" })}</dd></div>
          <div><dt className="label">Solicitado por</dt><dd className="mt-1">{nameOf(d.created_by)}</dd></div>
        </dl>
        {d.description && <p className="whitespace-pre-wrap rounded-xl bg-nude/60 p-4 text-sm leading-relaxed">{d.description}</p>}

        {d.status === "aprovacao" && (
          <div className="rounded-xl border border-line p-4">
            <div className="mb-3 text-sm font-medium">Registrar a resposta do cliente</div>
            <ActionForm action={reviewDemand} submit={null} keepOpen footer={<>
              <button name="decision" value="ajustes" className="btn-secondary">Solicitar ajustes</button>
              <button name="decision" value="aprovar" className="btn-primary">Aprovado</button>
            </>}>
              <input type="hidden" name="id" value={d.id} />
              <TextArea label="Comentário (opcional)" name="comment" rows={2} />
            </ActionForm>
          </div>
        )}

        <div>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2"><h3 className="text-sm font-semibold text-wine-900">Arquivos</h3>
            <FileUploader agencyId={w.agency.id} clientId={d.client_id} demandId={d.id} folder="Entregas" label="Anexar" /></div>
          <FileList files={(files ?? []) as ClientFile[]} profiles={w.profiles} canDelete={(f) => mgr || f.uploaded_by === w.me.id} empty="Nenhum anexo." />
        </div>

        {corrections.length > 0 && (
          <div><h3 className="mb-2 text-sm font-semibold text-wine-900">Correções</h3>
            <ul className="flex flex-col gap-2">{corrections.map((c) => (
              <li key={c.id} className="flex items-center justify-between gap-3 rounded-xl border border-line p-3 text-sm"><span>{c.description}</span><Badge tone={c.status === "resolvida" ? "ok" : "late"}>{c.status === "resolvida" ? "Resolvida" : "Pendente"}</Badge></li>
            ))}</ul>
          </div>
        )}

        <div>
          <h3 className="mb-3 text-sm font-semibold text-wine-900">Comentários</h3>
          <ul className="mb-3 flex flex-col gap-3">
            {(comments ?? []).map((c) => (
              <li key={c.id} className="flex gap-3"><Avatar name={nameOf(c.author_id)} size={28} />
                <div className="min-w-0 flex-1 rounded-xl bg-nude/60 px-3 py-2"><div className="text-xs text-ash">{nameOf(c.author_id)} · {fmtDateTime(c.created_at)}</div><p className="whitespace-pre-wrap text-sm">{c.body}</p></div>
              </li>
            ))}
          </ul>
          <ActionForm action={addComment} submit="Comentar" keepOpen>
            <input type="hidden" name="demand_id" value={d.id} />
            <TextArea label="Novo comentário" name="body" rows={2} />
          </ActionForm>
        </div>

        <details className="rounded-xl border border-line p-4">
          <summary className="cursor-pointer text-sm font-medium">Editar demanda</summary>
          <div className="mt-4"><DemandForm d={d} clients={w.clients} team={team} /></div>
          {(mgr || d.created_by === w.me.id) && (
            <form action={deleteDemand} className="mt-4 border-t border-line pt-4"><input type="hidden" name="id" value={d.id} /><ConfirmSubmit>Excluir demanda</ConfirmSubmit></form>
          )}
        </details>
      </div>
    </Modal>
  );
}
