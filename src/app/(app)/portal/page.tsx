import Link from "next/link";
import { loadWorkspace } from "@/lib/data";
import { requireRole } from "@/lib/session";
import { rolesFor } from "@/lib/nav";
import { STAGES, STAGE_DONE_LABEL, TYPE_LABEL, type ClientFile } from "@/lib/types";
import { fmtDate, fmtDateTime, fmtMonth } from "@/lib/utils";
import { Badge, Empty, PageHeader, Section, StageDots } from "@/components/ui";
import { ActionForm } from "@/components/ActionForm";
import { TextArea } from "@/components/forms";
import { FileList } from "@/components/FileList";
import { FilterBar } from "@/components/FilterBar";
import { reviewDemand, reviewProduction } from "@/app/actions/work";

export const metadata = { title: "Portal do cliente" };

export default async function PortalPage({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const { supabase, profile } = await requireRole(rolesFor("portal"));
  const sp = await searchParams;
  const w = await loadWorkspace();
  const isClient = profile.role === "cliente";
  const clientId = isClient ? profile.client_id : sp.cliente || w.productions.find((p) => p.current_stage === 5)?.client_id || w.clients[0]?.id;
  const client = w.clients.find((c) => c.id === clientId);

  if (!client) return (<><PageHeader title="Portal do cliente" /><Empty>{isClient ? "Seu acesso ainda não está ligado a uma empresa. Fale com a agência." : "Cadastre um cliente para usar o portal."}</Empty></>);

  const prods = w.productions.filter((p) => p.client_id === client.id);
  const waiting = prods.filter((p) => p.current_stage === 5);
  const demands = w.demands.filter((d) => d.client_id === client.id && d.status === "aprovacao");
  const inProgress = prods.filter((p) => p.current_stage < 5);
  const done = prods.filter((p) => p.current_stage > 5);
  const ids = [...waiting.map((p) => p.id)];
  const { data: filesData } = ids.length || demands.length
    ? await supabase.from("client_files").select("*").or([ids.length ? `production_id.in.(${ids.join(",")})` : "", demands.length ? `demand_id.in.(${demands.map((d) => d.id).join(",")})` : ""].filter(Boolean).join(",")).order("created_at", { ascending: false })
    : { data: [] };
  const files = (filesData ?? []) as ClientFile[];
  const firstName = profile.full_name.split(" ")[0];

  return (
    <>
      <PageHeader title={isClient ? `Olá, ${firstName}` : "Portal do cliente"}
        subtitle={waiting.length + demands.length
          ? `${waiting.length + demands.length} ${waiting.length + demands.length === 1 ? "item aguarda" : "itens aguardam"} a aprovação de ${client.company_name}.`
          : `Nada aguardando aprovação de ${client.company_name} agora.`} />
      {!isClient && (
        <>
          <p className="-mt-4 mb-4 text-sm text-ash">Você está vendo o portal como o cliente verá. Escolha a empresa:</p>
          <FilterBar search={false} selects={[{ name: "cliente", label: client.company_name, options: w.clients.filter((c) => c.id !== client.id).map((c) => [c.id, c.company_name]) }]} />
        </>
      )}

      <div className="flex flex-col gap-6">
        {waiting.map((p) => {
          const plan = w.stages.find((s) => s.production_id === p.id && s.stage === 1);
          const review = w.stages.find((s) => s.production_id === p.id && s.stage === 4);
          const pf = files.filter((f) => f.production_id === p.id && (f.stage ?? 0) >= 2);
          return (
            <section key={p.id} className="card overflow-hidden">
              <div className="bg-wine-900 px-6 py-5 text-white">
                <div className="text-sm text-white/60">Conteúdo do mês</div>
                <div className="font-[family-name:var(--font-display)] text-3xl font-semibold">{fmtMonth(p.month)}</div>
              </div>
              <div className="flex flex-col gap-6 p-6">
                {plan?.notes && <div><h3 className="mb-2 text-sm font-semibold text-wine-900">Planejamento, pautas e legendas</h3><p className="whitespace-pre-wrap rounded-xl bg-nude/60 p-4 text-sm leading-relaxed">{plan.notes}</p></div>}
                {review?.notes && <div><h3 className="mb-2 text-sm font-semibold text-wine-900">Observações da agência</h3><p className="whitespace-pre-wrap text-sm">{review.notes}</p></div>}
                <div><h3 className="mb-3 text-sm font-semibold text-wine-900">Materiais para aprovar · {pf.length}</h3>
                  <FileList files={pf} profiles={w.profiles} canDelete={() => false} empty="A agência ainda não anexou os materiais." /></div>
                <div className="rounded-xl border border-line p-4">
                  <ActionForm action={reviewProduction} submit={null} footer={<>
                    <button name="decision" value="ajustes" className="btn-secondary">Pedir ajustes</button>
                    <button name="decision" value="aprovar" className="btn-primary">Aprovar conteúdo</button>
                  </>}>
                    <input type="hidden" name="id" value={p.id} />
                    <TextArea label="Comentários (obrigatório para pedir ajustes: diga o que mudar)" name="comment" rows={3} />
                  </ActionForm>
                </div>
              </div>
            </section>
          );
        })}

        {demands.map((d) => (
          <section key={d.id} className="card card-pad">
            <div className="mb-1 text-xs text-ash">{TYPE_LABEL[d.type]} · prazo {fmtDate(d.due_date)}</div>
            <h2 className="text-lg font-semibold text-wine-900">{d.title}</h2>
            {d.description && <p className="mt-2 whitespace-pre-wrap text-sm text-ash">{d.description}</p>}
            <div className="mt-4"><FileList files={files.filter((f) => f.demand_id === d.id)} profiles={w.profiles} canDelete={() => false} empty="Sem anexos." /></div>
            <div className="mt-4 rounded-xl border border-line p-4">
              <ActionForm action={reviewDemand} submit={null} footer={<>
                <button name="decision" value="ajustes" className="btn-secondary">Pedir ajustes</button>
                <button name="decision" value="aprovar" className="btn-primary">Aprovar</button>
              </>}>
                <input type="hidden" name="id" value={d.id} />
                <TextArea label="Comentários" name="comment" rows={2} />
              </ActionForm>
            </div>
          </section>
        ))}

        <div className="grid gap-6 lg:grid-cols-2">
          <Section title="Em produção">
            {inProgress.length === 0 ? <Empty>Nenhuma produção em andamento.</Empty> : (
              <ul className="flex flex-col gap-4">{inProgress.map((p) => (
                <li key={p.id} className="rounded-xl border border-line p-4">
                  <div className="mb-3 flex items-center justify-between"><span className="font-medium">{fmtMonth(p.month)}</span><span className="text-xs text-ash">Etapa {p.current_stage} de 5</span></div>
                  <StageDots current={p.current_stage} size="lg" />
                  <div className="mt-2 text-sm text-ash">{STAGES[p.current_stage - 1].name}</div>
                </li>
              ))}</ul>
            )}
          </Section>
          <Section title="Aprovados">
            {done.length === 0 ? <Empty>Nenhum conteúdo aprovado ainda.</Empty> : (
              <ul className="divide-y divide-line">{done.map((p) => (
                <li key={p.id} className="flex items-center justify-between gap-3 py-3 text-sm">
                  <span className="font-medium">{fmtMonth(p.month)}</span>
                  <span className="text-ash">{fmtDateTime(p.approved_at)}</span>
                  <Badge tone="ok">{STAGE_DONE_LABEL}</Badge>
                </li>
              ))}</ul>
            )}
          </Section>
        </div>
        {isClient && <p className="text-center text-xs text-ash">Dúvidas? Fale com a sua social media{client.social_media_id ? `, ${w.profiles.find((x) => x.id === client.social_media_id)?.full_name}` : ""}. <Link href="/calendario" className="underline">Ver calendário</Link></p>}
      </div>
    </>
  );
}
