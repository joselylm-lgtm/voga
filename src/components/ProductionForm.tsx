import { createProduction } from "@/app/actions/work";
import { ActionForm } from "@/components/ActionForm";
import { Field, Select } from "@/components/forms";
import type { Client, Profile } from "@/lib/types";
import { currentMonth, today } from "@/lib/utils";

export function ProductionForm({ clients, team, defaultClient }: { clients: Client[]; team: Profile[]; defaultClient?: string }) {
  const opts = (roles: string[]) => {
    const list = [...team].sort((a, b) => Number(roles.includes(b.role)) - Number(roles.includes(a.role)));
    return list.map((p) => [p.id, p.full_name || p.email] as [string, string]);
  };
  const first = (role: string) => team.find((p) => p.role === role)?.id ?? "";
  const c = clients.find((x) => x.id === defaultClient);
  return (
    <ActionForm action={createProduction} submit="Criar produção">
      <p className="text-sm text-ash">A produção começa pelo planejamento. Cada etapa recebe prazo em dias úteis, conforme as configurações da agência.</p>
      <div className="grid gap-4 sm:grid-cols-2">
        <Select label="Cliente" name="client_id" required defaultValue={defaultClient ?? ""} placeholder="Selecione" options={clients.map((x) => [x.id, x.company_name])} className="sm:col-span-2" />
        <Field label="Mês de referência" name="month" type="month" defaultValue={currentMonth()} required />
        <Field label="Início do planejamento" name="start" type="date" defaultValue={today()} required />
        <Select label="Social Media" name="social_id" defaultValue={c?.social_media_id ?? first("social")} placeholder="—" options={opts(["social"])} />
        <Select label="Designer" name="designer_id" defaultValue={first("designer")} placeholder="—" options={opts(["designer"])} />
        <Select label="Videomaker" name="videomaker_id" defaultValue={first("videomaker")} placeholder="—" options={opts(["videomaker"])} />
        <Select label="Editor de vídeo" name="editor_id" defaultValue={first("editor")} placeholder="—" options={opts(["editor"])} />
      </div>
    </ActionForm>
  );
}
