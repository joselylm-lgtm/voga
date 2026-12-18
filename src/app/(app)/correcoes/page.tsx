import Link from "next/link";
import { Plus } from "lucide-react";
import { loadWorkspace } from "@/lib/data";
import { requireRole } from "@/lib/session";
import { rolesFor } from "@/lib/nav";
import { CORRECTION_STATUS_LABEL, isManager, type CorrectionStatus } from "@/lib/types";
import { fmtDateTime } from "@/lib/utils";
import { Avatar, Badge, DueBadge, Empty, Kpi, PageHeader } from "@/components/ui";
import { FilterBar } from "@/components/FilterBar";
import { Modal } from "@/components/Modal";
import { CorrectionForm } from "@/components/CorrectionForm";
import { setCorrectionStatus } from "@/app/actions/work";

export const metadata = { title: "Correções" };
const TONE: Record<CorrectionStatus, "late" | "wine" | "ok"> = { pendente: "late", andamento: "wine", resolvida: "ok" };

export default async function CorrectionsPage({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  await requireRole(rolesFor("correcoes"));
  const sp = await searchParams;
  const w = await loadWorkspace();
  const team = w.profiles.filter((p) => p.role !== "cliente" && p.active);
  const clientName = (id: string) => w.clients.find((c) => c.id === id)?.company_name ?? "";
  const nameOf = (id: string | null) => w.profiles.find((p) => p.id === id)?.full_name ?? "";
  const q = (sp.q ?? "").toLowerCase();
  const status = sp.status ?? (sp.todas ? "" : "abertas");
  const list = w.corrections.filter((c) =>
    (!q || c.description.toLowerCase().includes(q) || clientName(c.client_id).toLowerCase().includes(q)) &&
    (!status || (status === "abertas" ? c.status !== "resolvida" : c.status === status)) &&
    (!sp.cliente || c.client_id === sp.cliente) &&
    (!sp.origem || c.origin === sp.origem) &&
    (!sp.minhas || c.assignee_id === w.me.id));
  const open = sp.abrir ? w.corrections.find((c) => c.id === sp.abrir) : undefined;
  const resolved = w.corrections.filter((c) => c.status === "resolvida");
  const fromClient = w.corrections.filter((c) => c.origin === "cliente").length;

  return (
    <>
      <PageHeader title="Correções" subtitle="Tudo o que voltou da revisão interna ou do cliente, com responsável e prazo."
        actions={w.clients.length > 0 && (
          <Modal title="Nova correção" trigger={<><Plus className="size-4" /> Nova correção</>}>
            <CorrectionForm clients={w.clients} team={team} demands={w.demands} />
          </Modal>
        )} />
      <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-4">
        <Kpi label="Pendentes" value={w.corrections.filter((c) => c.status === "pendente").length} tone="alert" />
        <Kpi label="Em andamento" value={w.corrections.filter((c) => c.status === "andamento").length} />
        <Kpi label="Resolvidas" value={resolved.length} />
        <Kpi label="Pedidas pelo cliente" value={fromClient} hint={`${w.corrections.length ? Math.round((fromClient / w.corrections.length) * 100) : 0}% do total`} />
      </div>
      <FilterBar search="Descrição ou cliente"
        selects={[
          { name: "status", label: "Abertas", options: [["", "Todas"], ...Object.entries(CORRECTION_STATUS_LABEL)] as [string, string][] },
          { name: "cliente", label: "Todos os clientes", options: w.clients.map((c) => [c.id, c.company_name]) },
          { name: "origem", label: "Todas as origens", options: [["interna", "Revisão interna"], ["cliente", "Pedido do cliente"]] },
        ]}
        toggles={[{ name: "minhas", label: "Minhas" }]} />
      {list.length === 0 ? <Empty>Nenhuma correção {status === "abertas" ? "em aberto" : "com esses filtros"}.</Empty> : (
        <ul className="flex flex-col gap-3">
          {list.map((c) => (
            <li key={c.id} className="card flex flex-wrap items-center gap-4 p-4 sm:px-5">
              <div className="min-w-0 flex-1 basis-72">
                <Link href={`/correcoes?abrir=${c.id}`} scroll={false} className="font-medium hover:text-wine-800">{c.description}</Link>
                <div className="mt-1 flex flex-wrap items-center gap-x-2 text-xs text-ash">
                  <Link href={`/clientes/${c.client_id}`} className="hover:text-wine-800">{clientName(c.client_id)}</Link>
                  <span>· {c.origin === "cliente" ? "Pedido do cliente" : "Revisão interna"}</span>
                  {c.production_id && <Link href={`/producao/${c.production_id}`} className="hover:text-wine-800">· Produção mensal</Link>}
                  {c.demand_id && <Link href={`/demandas?abrir=${c.demand_id}`} className="hover:text-wine-800">· Demanda</Link>}
                  <span>· aberta {fmtDateTime(c.created_at)}</span>
                </div>
              </div>
              <div className="flex items-center gap-2">{c.assignee_id ? <><Avatar name={nameOf(c.assignee_id)} size={24} /><span className="text-sm">{nameOf(c.assignee_id)}</span></> : <Badge tone="warn">Sem responsável</Badge>}</div>
              <DueBadge due={c.due_date} done={c.status === "resolvida"} />
              <Badge tone={TONE[c.status]}>{CORRECTION_STATUS_LABEL[c.status]}</Badge>
              <form action={setCorrectionStatus} className="flex gap-1">
                <input type="hidden" name="id" value={c.id} />
                {c.status === "pendente" && <button name="status" value="andamento" className="btn-secondary btn-sm">Iniciar</button>}
                {c.status !== "resolvida" ? <button name="status" value="resolvida" className="btn-primary btn-sm">Resolver</button>
                  : <button name="status" value="pendente" className="btn-ghost btn-sm">Reabrir</button>}
              </form>
            </li>
          ))}
        </ul>
      )}
      {open && (isManager(w.me.role) || open.assignee_id === w.me.id || open.requested_by === w.me.id || w.me.role === "social") && (
        <Modal title="Editar correção" defaultOpen closeHref="/correcoes">
          <CorrectionForm c={open} clients={w.clients} team={team} demands={w.demands} />
        </Modal>
      )}
    </>
  );
}
