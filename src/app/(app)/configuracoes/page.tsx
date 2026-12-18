import { getSession } from "@/lib/session";
import { ROLE_LABEL, STAGES, isManager, type Role } from "@/lib/types";
import { PageHeader, Section } from "@/components/ui";
import { ActionForm } from "@/components/ActionForm";
import { Field, TextArea } from "@/components/forms";
import { changePassword, saveAgency, updateMyProfile } from "@/app/actions/admin";

export const metadata = { title: "Configurações" };

const ACCESS: [Role, string][] = [
  ["ceo", "Acesso integral: todos os clientes, valores, equipe, metas, relatórios e configurações."],
  ["gestao", "Igual à CEO, exceto alterar a agência e promover alguém a CEO."],
  ["social", "Seus clientes: cadastro, identidade estratégica, planejamento, revisão, correções e envio para aprovação."],
  ["designer", "Só as demandas e produções atribuídas a ele, com o briefing e os arquivos do cliente."],
  ["videomaker", "Só as produções atribuídas: roteiros, referências e informações para gravar."],
  ["editor", "Só as produções atribuídas: vídeos brutos, roteiros e entrega dos arquivos finais."],
  ["cliente", "Somente o Portal do cliente da própria empresa: ver materiais, aprovar ou pedir ajustes."],
];

export default async function SettingsPage() {
  const { profile, agency, user } = await getSession();
  const ceo = profile.role === "ceo";
  return (
    <>
      <PageHeader title="Configurações" />
      <div className="grid gap-6 xl:grid-cols-2">
        <Section title="Seu perfil">
          <ActionForm action={updateMyProfile} keepOpen>
            <Field label="Nome" name="full_name" defaultValue={profile.full_name} required />
            <Field label="E-mail" name="email" defaultValue={user.email} disabled />
            <Field label="Cargo" name="role" defaultValue={ROLE_LABEL[profile.role]} disabled />
          </ActionForm>
        </Section>
        <Section title="Senha">
          <ActionForm action={changePassword} submit="Alterar senha" keepOpen>
            <Field label="Nova senha" name="password" type="password" minLength={8} autoComplete="new-password" required hint="Mínimo de 8 caracteres." />
          </ActionForm>
        </Section>

        {isManager(profile.role) && (
          <Section title="Agência e prazos" className="xl:col-span-2">
            {ceo ? (
              <ActionForm action={saveAgency} keepOpen>
                <Field label="Nome da agência" name="name" defaultValue={agency.name} required />
                <div>
                  <div className="label mb-2">Prazo de cada etapa, em dias úteis</div>
                  <div className="grid gap-3 sm:grid-cols-5">
                    {STAGES.map((s, i) => <Field key={s.n} label={`${s.n}. ${s.name}`} name={`d${s.n}`} type="number" min="1" max="30" defaultValue={agency.stage_days?.[i] ?? 3} />)}
                  </div>
                </div>
                <TextArea label="Feriados (um por linha, AAAA-MM-DD). Não contam como dias úteis." name="holidays" defaultValue={(agency.holidays ?? []).join("\n")} rows={4} />
              </ActionForm>
            ) : <p className="text-sm text-ash">Somente a CEO altera o nome da agência e os prazos. Prazos atuais: {agency.stage_days.join(" · ")} dias úteis.</p>}
          </Section>
        )}

        <Section title="Quem vê o quê" className="xl:col-span-2">
          <ul className="divide-y divide-line">
            {ACCESS.map(([r, d]) => (
              <li key={r} className="grid gap-1 py-3 text-sm sm:grid-cols-[10rem_1fr]"><span className="font-medium text-wine-900">{ROLE_LABEL[r]}</span><span className="text-ash">{d}</span></li>
            ))}
          </ul>
          <p className="mt-3 text-xs text-ash">Essas regras são aplicadas pelo próprio banco de dados (Row Level Security), não apenas pela interface.</p>
        </Section>
      </div>
    </>
  );
}
