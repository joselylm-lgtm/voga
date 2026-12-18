import { saveClient } from "@/app/actions/clients";
import { ActionForm } from "@/components/ActionForm";
import { Field, Select, TextArea } from "@/components/forms";
import { CONTRACT_LABEL, SERVICES, type Client, type ClientPrivate, type Profile } from "@/lib/types";

export function ClientForm({ client, priv, socials, canSeePrivate }: { client?: Client; priv?: ClientPrivate | null; socials: Profile[]; canSeePrivate: boolean }) {
  const c = client;
  const group = (title: string, children: React.ReactNode) => (
    <fieldset className="card card-pad">
      <legend className="sr-only">{title}</legend>
      <h2 className="mb-4 text-[15px] font-semibold text-wine-900">{title}</h2>
      <div className="grid gap-4 sm:grid-cols-2">{children}</div>
    </fieldset>
  );
  return (
    <ActionForm action={saveClient} submit={c ? "Salvar alterações" : "Cadastrar cliente"} className="gap-6">
      {c && <input type="hidden" name="id" value={c.id} />}
      {group("Empresa", <>
        <Field label="Nome da empresa" name="company_name" defaultValue={c?.company_name} required className="sm:col-span-2" />
        <Field label="Nome do responsável" name="contact_name" defaultValue={c?.contact_name ?? ""} />
        <Field label="Segmento" name="segment" defaultValue={c?.segment ?? ""} />
        <Field label="Endereço" name="address" defaultValue={c?.address ?? ""} className="sm:col-span-2" />
      </>)}
      {group("Contato e redes", <>
        <Field label="Telefone" name="phone" type="tel" defaultValue={c?.phone ?? ""} />
        <Field label="WhatsApp" name="whatsapp" type="tel" defaultValue={c?.whatsapp ?? ""} />
        <Field label="E-mail" name="email" type="email" defaultValue={c?.email ?? ""} />
        <Field label="Site" name="website" defaultValue={c?.website ?? ""} placeholder="https://" />
        <Field label="Instagram" name="instagram" defaultValue={c?.instagram ?? ""} placeholder="@perfil" />
        <Field label="Facebook" name="facebook" defaultValue={c?.facebook ?? ""} />
        <Field label="TikTok" name="tiktok" defaultValue={c?.tiktok ?? ""} placeholder="@perfil" />
      </>)}
      {group("Contrato", <>
        <Field label="Data de início do contrato" name="contract_start" type="date" defaultValue={c?.contract_start ?? ""} />
        <Select label="Status do contrato" name="contract_status" defaultValue={c?.contract_status ?? "ativo"} options={Object.entries(CONTRACT_LABEL)} />
        {canSeePrivate && <Field label="Valor mensal (R$)" name="monthly_fee" type="number" step="0.01" min="0" defaultValue={priv?.monthly_fee ?? ""} />}
        <Select label="Social Media responsável" name="social_media_id" defaultValue={c?.social_media_id ?? ""} placeholder="Selecione" options={socials.map((p) => [p.id, p.full_name || p.email])} />
        <div className="field sm:col-span-2">
          <span className="label">Serviços contratados</span>
          <div className="flex flex-wrap gap-2">
            {SERVICES.map((s) => (
              <label key={s} className="flex cursor-pointer items-center gap-2 rounded-full border border-line px-3 py-1.5 text-sm has-[:checked]:border-wine-800 has-[:checked]:bg-wine-50 has-[:checked]:text-wine-900">
                <input type="checkbox" name="services" value={s} defaultChecked={c?.services?.includes(s)} className="accent-wine-800" /> {s}
              </label>
            ))}
          </div>
        </div>
      </>)}
      {group("Escopo mensal", <>
        <Field label="Cards por mês" name="monthly_cards" type="number" min="0" defaultValue={c?.monthly_cards ?? 0} />
        <Field label="Vídeos por mês" name="monthly_videos" type="number" min="0" defaultValue={c?.monthly_videos ?? 0} />
        <Field label="Stories por mês" name="monthly_stories" type="number" min="0" defaultValue={c?.monthly_stories ?? 0} />
        <Field label="Gravações por mês" name="monthly_recordings" type="number" min="0" defaultValue={c?.monthly_recordings ?? 0} />
      </>)}
      {canSeePrivate && group("Interno", <TextArea label="Observações internas (visível só para CEO e gestão)" name="internal_notes" defaultValue={priv?.internal_notes ?? ""} rows={4} className="sm:col-span-2" />)}
    </ActionForm>
  );
}
