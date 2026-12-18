import { saveCorrection } from "@/app/actions/work";
import { ActionForm } from "@/components/ActionForm";
import { Field, Select, TextArea } from "@/components/forms";
import { CORRECTION_STATUS_LABEL, ROLE_LABEL, type Client, type Correction, type Demand, type Profile } from "@/lib/types";
import { addDays, today } from "@/lib/utils";

export function CorrectionForm({ c, clients, team, demands, defaults }: {
  c?: Correction; clients: Client[]; team: Profile[]; demands: Demand[];
  defaults?: { client_id?: string; production_id?: string; demand_id?: string; assignee_id?: string };
}) {
  return (
    <ActionForm action={saveCorrection} submit={c ? "Salvar" : "Registrar correção"}>
      {c && <input type="hidden" name="id" value={c.id} />}
      {(c?.production_id || defaults?.production_id) && <input type="hidden" name="production_id" value={c?.production_id ?? defaults?.production_id} />}
      <TextArea label="O que precisa ser corrigido" name="description" defaultValue={c?.description} required rows={3} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Select label="Cliente" name="client_id" required defaultValue={c?.client_id ?? defaults?.client_id ?? ""} placeholder="Selecione" options={clients.map((x) => [x.id, x.company_name])} />
        <Select label="Demanda relacionada" name="demand_id" defaultValue={c?.demand_id ?? defaults?.demand_id ?? ""} placeholder="Nenhuma" options={demands.filter((d) => d.status !== "concluida" || d.id === c?.demand_id).map((d) => [d.id, d.title])} />
        <Select label="Responsável pela correção" name="assignee_id" defaultValue={c?.assignee_id ?? defaults?.assignee_id ?? ""} placeholder="Sem responsável" options={team.map((p) => [p.id, `${p.full_name || p.email} · ${ROLE_LABEL[p.role]}`])} />
        <Field label="Prazo" name="due_date" type="date" defaultValue={c?.due_date ?? addDays(today(), 1)} />
        <Select label="Origem" name="origin" defaultValue={c?.origin ?? "interna"} options={[["interna", "Revisão interna"], ["cliente", "Pedido do cliente"]]} />
        <Select label="Status" name="status" defaultValue={c?.status ?? "pendente"} options={Object.entries(CORRECTION_STATUS_LABEL)} />
      </div>
    </ActionForm>
  );
}
