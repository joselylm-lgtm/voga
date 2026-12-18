import { UserPlus } from "lucide-react";
import { loadWorkspace } from "@/lib/data";
import { requireRole } from "@/lib/session";
import { rolesFor } from "@/lib/nav";
import { memberStats } from "@/lib/metrics";
import { ROLE_LABEL, isManager, type Role } from "@/lib/types";
import { fmtDateTime } from "@/lib/utils";
import { Avatar, Badge, Empty, PageHeader, Progress, Section } from "@/components/ui";
import { Modal } from "@/components/Modal";
import { ActionForm } from "@/components/ActionForm";
import { Field, Select } from "@/components/forms";
import { ConfirmSubmit } from "@/components/ConfirmSubmit";
import { cancelInvite, inviteMember, updateMember } from "@/app/actions/admin";

export const metadata = { title: "Equipe" };

export default async function TeamPage() {
  const { supabase, profile } = await requireRole(rolesFor("equipe"));
  const w = await loadWorkspace();
  const mgr = isManager(profile.role);
  const { data: invites } = mgr ? await supabase.from("invites").select("*").is("accepted_at", null).order("created_at", { ascending: false }) : { data: [] };
  const roleOptions = (Object.entries(ROLE_LABEL) as [Role, string][]).filter(([r]) => profile.role === "ceo" || r !== "ceo");
  const staff = w.profiles.filter((p) => p.role !== "cliente");
  const clientsUsers = w.profiles.filter((p) => p.role === "cliente");
  const clientName = (id: string | null) => w.clients.find((c) => c.id === id)?.company_name ?? "—";

  return (
    <>
      <PageHeader title="Equipe" subtitle="Cada pessoa vê apenas o que o cargo dela permite. Convide pelo e-mail e defina o cargo."
        actions={mgr && (
          <Modal title="Convidar pessoa" trigger={<><UserPlus className="size-4" /> Convidar</>}>
            <ActionForm action={inviteMember} submit="Criar convite">
              <Field label="Nome" name="full_name" required />
              <Field label="E-mail" name="email" type="email" required />
              <Select label="Cargo" name="role" defaultValue="social" options={roleOptions} />
              <Select label="Empresa (só para o cargo Cliente)" name="client_id" placeholder="—" options={w.clients.map((c) => [c.id, c.company_name])} />
              <p className="text-xs text-ash">Depois de criar, envie à pessoa o endereço do VOGA. Ela cria a conta em “Criar conta” com este e-mail e entra direto na sua agência com o cargo escolhido.</p>
            </ActionForm>
          </Modal>
        )} />

      <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {staff.map((p) => {
          const s = memberStats(w, p.id);
          return (
            <li key={p.id} className="card card-pad flex flex-col gap-4">
              <div className="flex items-center gap-3">
                <Avatar name={p.full_name} size={44} />
                <div className="min-w-0 flex-1"><div className="truncate font-semibold text-wine-900">{p.full_name || "Sem nome"}</div><div className="truncate text-sm text-ash">{p.email}</div></div>
                <Badge tone={p.active ? "wine" : "mute"}>{p.active ? ROLE_LABEL[p.role] : "Inativo"}</Badge>
              </div>
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="rounded-lg bg-nude/70 py-2"><div className="font-semibold text-wine-900">{s.open}</div><div className="text-[11px] text-ash">Em aberto</div></div>
                <div className="rounded-lg bg-nude/70 py-2"><div className={s.late ? "font-semibold text-wine-700" : "font-semibold text-wine-900"}>{s.late}</div><div className="text-[11px] text-ash">Atrasadas</div></div>
                <div className="rounded-lg bg-nude/70 py-2"><div className="font-semibold text-wine-900">{s.delivered}</div><div className="text-[11px] text-ash">Entregas/mês</div></div>
              </div>
              <div><div className="mb-1.5 flex justify-between text-xs text-ash"><span>Entregas no prazo</span><span>{s.onTimeRate}%</span></div><Progress value={s.onTimeRate} /></div>
              {mgr && p.id !== profile.id && (profile.role === "ceo" || p.role !== "ceo") && (
                <Modal title={`Editar ${p.full_name || p.email}`} trigger="Editar" triggerClassName="btn-secondary btn-sm self-start">
                  <ActionForm action={updateMember}>
                    <input type="hidden" name="id" value={p.id} />
                    <Field label="Nome" name="full_name" defaultValue={p.full_name} />
                    <Select label="Cargo" name="role" defaultValue={p.role} options={roleOptions} />
                    <Select label="Acesso" name="active" defaultValue={String(p.active)} options={[["true", "Ativo"], ["false", "Inativo (bloqueia o acesso)"]]} />
                  </ActionForm>
                </Modal>
              )}
            </li>
          );
        })}
      </ul>

      {mgr && (
        <div className="mt-8 grid gap-6 xl:grid-cols-2">
          <Section title={`Clientes com acesso ao portal · ${clientsUsers.length}`}>
            {clientsUsers.length === 0 ? <Empty>Convide clientes com o cargo “Cliente” para aprovarem conteúdos no portal.</Empty> : (
              <ul className="divide-y divide-line">{clientsUsers.map((p) => (
                <li key={p.id} className="flex items-center gap-3 py-3"><Avatar name={p.full_name} size={30} /><div className="min-w-0 flex-1"><div className="truncate text-sm font-medium">{p.full_name || p.email}</div><div className="truncate text-xs text-ash">{clientName(p.client_id)} · {p.email}</div></div>
                  <Modal title={`Editar ${p.full_name || p.email}`} trigger="Editar" triggerClassName="btn-ghost btn-sm">
                    <ActionForm action={updateMember}>
                      <input type="hidden" name="id" value={p.id} /><input type="hidden" name="role" value="cliente" />
                      <Field label="Nome" name="full_name" defaultValue={p.full_name} />
                      <Select label="Empresa" name="client_id" defaultValue={p.client_id ?? ""} options={w.clients.map((c) => [c.id, c.company_name])} />
                      <Select label="Acesso" name="active" defaultValue={String(p.active)} options={[["true", "Ativo"], ["false", "Inativo"]]} />
                    </ActionForm>
                  </Modal>
                </li>
              ))}</ul>
            )}
          </Section>
          <Section title={`Convites pendentes · ${invites?.length ?? 0}`}>
            {!invites?.length ? <Empty>Nenhum convite pendente.</Empty> : (
              <ul className="divide-y divide-line">{invites.map((i) => (
                <li key={i.id} className="flex flex-wrap items-center gap-3 py-3">
                  <div className="min-w-0 flex-1"><div className="truncate text-sm font-medium">{i.full_name || i.email}</div><div className="truncate text-xs text-ash">{i.email} · {ROLE_LABEL[i.role as Role]}{i.client_id ? ` · ${clientName(i.client_id)}` : ""} · {fmtDateTime(i.created_at)}</div></div>
                  <form action={cancelInvite}><input type="hidden" name="id" value={i.id} /><ConfirmSubmit confirm="Cancelar convite">Cancelar</ConfirmSubmit></form>
                </li>
              ))}</ul>
            )}
          </Section>
        </div>
      )}
    </>
  );
}
