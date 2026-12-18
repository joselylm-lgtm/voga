import { saveDemand } from "@/app/actions/work";
import { ActionForm } from "@/components/ActionForm";
import { Field, Select, TextArea } from "@/components/forms";
import { DEMAND_STATUS_LABEL, PRIORITY_LABEL, ROLE_LABEL, TYPE_LABEL, type Client, type Demand, type Profile } from "@/lib/types";

export function DemandForm({ d, clients, team, defaultClient }: { d?: Demand; clients: Client[]; team: Profile[]; defaultClient?: string }) {
  return (
    <ActionForm action={saveDemand} submit={d ? "Salvar" : "Criar demanda"}>
      {d && <input type="hidden" name="id" value={d.id} />}
      <Field label="Título" name="title" defaultValue={d?.title} required placeholder="Ex.: Carrossel lançamento coleção verão" />
      <div className="grid gap-4 sm:grid-cols-2">
        <Select label="Cliente" name="client_id" required defaultValue={d?.client_id ?? defaultClient ?? ""} placeholder="Selecione" options={clients.map((c) => [c.id, c.company_name])} />
        <Select label="Tipo" name="type" defaultValue={d?.type ?? "card"} options={Object.entries(TYPE_LABEL)} />
        <Select label="Responsável" name="assignee_id" defaultValue={d?.assignee_id ?? ""} placeholder="Sem responsável" options={team.map((p) => [p.id, `${p.full_name || p.email} · ${ROLE_LABEL[p.role]}`])} />
        <Field label="Prazo" name="due_date" type="date" defaultValue={d?.due_date ?? ""} />
        <Select label="Prioridade" name="priority" defaultValue={d?.priority ?? "media"} options={Object.entries(PRIORITY_LABEL)} />
        <Select label="Status" name="status" defaultValue={d?.status ?? "aberta"} options={Object.entries(DEMAND_STATUS_LABEL)} />
      </div>
      <TextArea label="Descrição e briefing" name="description" defaultValue={d?.description ?? ""} rows={4} />
    </ActionForm>
  );
}
