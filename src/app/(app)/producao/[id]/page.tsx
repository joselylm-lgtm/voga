import Link from "next/link";
import { notFound } from "next/navigation";
import { CheckCircle2, Send } from "lucide-react";
import { loadWorkspace } from "@/lib/data";
import { requireRole } from "@/lib/session";
import { rolesFor } from "@/lib/nav";
import { stageOwners } from "@/lib/metrics";
import { STAGES, STAGE_DONE_LABEL, isManager, type ClientFile, type Production, type Stage } from "@/lib/types";
import { cn, fmtDate, fmtDateTime, fmtMonth } from "@/lib/utils";
import { Avatar, Badge, DueBadge, PageHeader, Section } from "@/components/ui";
import { Checklist } from "@/components/Checklist";
import { ActionForm } from "@/components/ActionForm";
import { Field, Select, TextArea } from "@/components/forms";
import { FileUploader } from "@/components/FileUploader";
import { FileList } from "@/components/FileList";
import { Modal } from "@/components/Modal";
import { CorrectionForm } from "@/components/CorrectionForm";
import { ConfirmSubmit } from "@/components/ConfirmSubmit";
import { advanceStage, deleteProduction, reviewProduction, saveStageDue, saveStageNotes, updateProductionTeam } from "@/app/actions/work";

export const metadata = { title: "Produção" };

const NOTE_HINT: Record<number, string> = {
  1: "Calendário editorial, pautas, roteiros, legendas e briefings para designer e videomaker.",
  2: "Observações da produção: o que foi criado, links de gravação, pendências.",
  3: "Observações da edição: versões, trilhas, ajustes de áudio e imagem.",
  4: "Notas da revisão final antes de enviar ao cliente.",
  5: "Retorno do cliente.",
};

export default async function ProductionDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, profile } = await requireRole(rolesFor("producao"));
  const w = await loadWorkspace();
  const p = w.productions.find((x) => x.id === id);
  if (!p) notFound();
  const client = w.clients.find((c) => c.id === p.client_id)!;
  const stages = w.stages.filter((s) => s.production_id === p.id).sort((a, b) => a.stage - b.stage);
  const { data: filesData } = await supabase.from("client_files").select("*").eq("production_id", p.id).order("created_at", { ascending: false });
  const files = (filesData ?? []) as ClientFile[];
  const mgr = isManager(profile.role);
  const me = profile.id;
  const isSocial = p.social_id === me || client?.social_media_id === me;
  const canEdit = (n: number) => mgr || ([1, 4, 5].includes(n) && isSocial) || (n === 2 && [p.designer_id, p.videomaker_id].includes(me)) || (n === 3 && p.editor_id === me);
  const nameOf = (pid: string | null) => w.profiles.find((x) => x.id === pid)?.full_name ?? "—";
  const team = w.profiles.filter((x) => x.role !== "cliente" && x.active);
  const corrections = w.corrections.filter((c) => c.production_id === p.id);
  const s = client.strategy ?? {};

  return (
    <>
      <div className="mb-2 text-sm text-ash"><Link href="/producao" className="hover:text-wine-800">Produção</Link> / {client.company_name}</div>
      <PageHeader title={`${client.company_name} · ${fmtMonth(p.month)}`}
        subtitle={p.current_stage > 5 ? `Aprovado em ${fmtDateTime(p.approved_at)}. ${STAGE_DONE_LABEL}.` : `Etapa ${p.current_stage} de 5 · ${STAGES[p.current_stage - 1].name}`}
        actions={<Link href={`/clientes/${client.id}?tab=estrategia`} className="btn-secondary">Ver cliente</Link>} />

      {/* Linha do tempo das etapas */}
      <ol className="mb-8 grid grid-cols-5 gap-2">
        {STAGES.map((d) => {
          const st = stages.find((x) => x.stage === d.n);
          const state = d.n < p.current_stage ? "done" : d.n === p.current_stage ? "now" : "next";
          return (
            <li key={d.n} className="min-w-0">
              <a href={`#etapa-${d.n}`} className="block">
                <div className={cn("h-1.5 rounded-full", state === "done" ? "bg-wine-800" : state === "now" ? "bg-wine-700/50" : "bg-nude")} />
                <div className={cn("mt-2 truncate text-xs font-medium sm:text-sm", state === "next" ? "text-ash" : "text-wine-900")}>{d.n}. <span className="hidden sm:inline">{d.name}</span></div>
                <div className="hidden truncate text-xs text-ash sm:block">{st?.completed_on ? `Concluída ${fmtDate(st.completed_on)}` : st?.due_on ? `Prazo ${fmtDate(st.due_on)}` : d.owners}</div>
              </a>
            </li>
          );
        })}
      </ol>

      <div className="grid gap-6 xl:grid-cols-[1fr_340px]">
        <div className="flex flex-col gap-6">
          {STAGES.map((d) => {
            const st = stages.find((x) => x.stage === d.n);
            if (!st) return null;
            return <StageCard key={d.n} p={p} st={st} n={d.n} editable={canEdit(d.n) && d.n === p.current_stage} canEditAny={canEdit(d.n)} files={files.filter((f) => f.stage === d.n)} />;
          })}
        </div>

        <aside className="flex flex-col gap-6">
          <Section title="Equipe deste mês">
            <ul className="flex flex-col gap-3 text-sm">
              {[["Social Media", p.social_id], ["Designer", p.designer_id], ["Videomaker", p.videomaker_id], ["Editor de vídeo", p.editor_id]].map(([l, v]) => (
                <li key={l} className="flex items-center gap-3"><Avatar name={nameOf(v)} size={28} /><div><div className="text-xs text-ash">{l}</div><div>{nameOf(v)}</div></div></li>
              ))}
            </ul>
            {(mgr || isSocial) && (
              <div className="mt-4">
                <Modal title="Equipe da produção" trigger="Alterar equipe" triggerClassName="btn-secondary btn-sm w-full">
                  <ActionForm action={updateProductionTeam}>
                    <input type="hidden" name="id" value={p.id} />
                    {([["social_id", "Social Media"], ["designer_id", "Designer"], ["videomaker_id", "Videomaker"], ["editor_id", "Editor de vídeo"]] as const).map(([k, l]) => (
                      <Select key={k} label={l} name={k} defaultValue={p[k] ?? ""} placeholder="—" options={team.map((x) => [x.id, x.full_name || x.email])} />
                    ))}
                  </ActionForm>
                </Modal>
              </div>
            )}
          </Section>

          <Section title="Briefing da marca">
            <dl className="flex flex-col gap-3 text-sm">
              {([["Tom de voz", s.tone], ["Público-alvo", s.audience], ["Pilares editoriais", s.pillars], ["Referências criativas", s.creative_refs]] as const).map(([l, v]) => (
                <div key={l}><dt className="label">{l}</dt><dd className={cn("mt-0.5 whitespace-pre-wrap", !v && "text-ash")}>{v || "Não definido"}</dd></div>
              ))}
              <div><dt className="label">Escopo do mês</dt><dd className="mt-0.5">{client.monthly_cards} cards · {client.monthly_videos} vídeos · {client.monthly_stories} stories · {client.monthly_recordings} gravações</dd></div>
              {client.instagram && <div><dt className="label">Instagram</dt><dd className="mt-0.5">{client.instagram}</dd></div>}
            </dl>
            <Link href={`/clientes/${client.id}?tab=arquivos`} className="btn-ghost btn-sm mt-3 -ml-3">Arquivos da marca →</Link>
          </Section>

          <Section title={`Correções · ${corrections.length}`}>
            {corrections.length === 0 ? <p className="text-sm text-ash">Nenhuma correção nesta produção.</p> : (
              <ul className="flex flex-col gap-2">
                {corrections.map((c) => (
                  <li key={c.id}><Link href={`/correcoes?abrir=${c.id}`} className="flex items-start justify-between gap-2 rounded-lg border border-line p-2.5 text-sm hover:bg-nude/50">
                    <span className="line-clamp-2">{c.description}</span><Badge tone={c.status === "resolvida" ? "ok" : "late"}>{c.status === "resolvida" ? "Ok" : "Pendente"}</Badge></Link></li>
                ))}
              </ul>
            )}
          </Section>

          {mgr && (
            <form action={async (fd) => { "use server"; await deleteProduction(fd); const { redirect } = await import("next/navigation"); redirect("/producao"); }}>
              <input type="hidden" name="id" value={p.id} />
              <ConfirmSubmit confirm="Excluir esta produção">Excluir produção</ConfirmSubmit>
            </form>
          )}
        </aside>
      </div>
    </>
  );

  function StageCard({ p, st, n, editable, canEditAny, files }: { p: Production; st: Stage; n: number; editable: boolean; canEditAny: boolean; files: ClientFile[] }) {
    const def = STAGES[n - 1];
    const owners = stageOwners(p, n).filter(Boolean) as string[];
    const state = n < p.current_stage ? "done" : n === p.current_stage ? "now" : "next";
    return (
      <section id={`etapa-${n}`} className={cn("card scroll-mt-6", state === "now" && "border-wine-100 ring-1 ring-wine-100", state === "next" && "opacity-70")}>
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <span className={cn("grid size-9 place-items-center rounded-full text-sm font-semibold", state === "done" ? "bg-wine-800 text-white" : state === "now" ? "bg-wine-100 text-wine-900" : "bg-nude text-ash")}>
              {state === "done" ? <CheckCircle2 className="size-5" /> : n}
            </span>
            <div><h2 className="font-semibold text-wine-900">{def.name}</h2><div className="text-xs text-ash">{owners.length ? owners.map(nameOf).join(" e ") : def.owners}</div></div>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            {st.started_on && <span className="text-ash">Início {fmtDate(st.started_on)}</span>}
            {st.completed_on ? <Badge tone="ok">Concluída {fmtDate(st.completed_on)}</Badge> : st.status === "ajustes" ? <Badge tone="late">Ajustes pedidos</Badge> : state === "now" ? <DueBadge due={st.due_on} /> : <Badge tone="mute">Aguardando</Badge>}
          </div>
        </header>
        {state !== "next" && (
          <div className="flex flex-col gap-5 px-5 py-5 sm:px-6">
            {def.items.length > 0 && <Checklist productionId={p.id} stage={n} items={def.items} checked={st.checklist ?? {}} editable={editable} />}

            {n === 5 && p.current_stage === 5 && (
              <div className="rounded-xl bg-[#f6e7dc]/50 p-4 text-sm">
                <p className="mb-3">O conteúdo está no <Link href="/portal" className="font-medium text-wine-800 underline">Portal do cliente</Link> aguardando aprovação. Se o cliente respondeu por outro canal, registre aqui.</p>
                {canEditAny && (
                  <ActionForm action={reviewProduction} submit={null} footer={<>
                    <button name="decision" value="ajustes" className="btn-secondary">Cliente pediu ajustes</button>
                    <button name="decision" value="aprovar" className="btn-primary">Cliente aprovou</button>
                  </>}>
                    <input type="hidden" name="id" value={p.id} />
                    <TextArea label="Comentário do cliente" name="comment" rows={2} />
                  </ActionForm>
                )}
              </div>
            )}
            {n === 5 && p.approval_comment && <p className="text-sm"><span className="label">Retorno do cliente: </span>{p.approval_comment}</p>}

            {(st.notes || canEditAny) && n < 5 && (
              canEditAny ? (
                <ActionForm action={saveStageNotes} submit="Salvar anotações" keepOpen>
                  <input type="hidden" name="production_id" value={p.id} /><input type="hidden" name="stage" value={n} />
                  <TextArea label={n === 1 ? "Planejamento e briefings" : "Anotações"} name="notes" defaultValue={st.notes} rows={n === 1 ? 6 : 3} placeholder={NOTE_HINT[n]} />
                </ActionForm>
              ) : (
                <div><div className="label mb-1">{n === 1 ? "Planejamento e briefings" : "Anotações"}</div><p className="whitespace-pre-wrap rounded-xl bg-nude/60 p-3 text-sm">{st.notes}</p></div>
              )
            )}

            {n < 5 && (
              <div>
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-wine-900">Arquivos da etapa · {files.length}</h3>
                  {canEditAny && <FileUploader agencyId={w.agency.id} clientId={p.client_id} productionId={p.id} stage={n} folder={n === 1 ? "Referências" : "Entregas"} label="Anexar" />}
                </div>
                <FileList files={files} profiles={w.profiles} canDelete={(f) => mgr || f.uploaded_by === me} empty="Nenhum arquivo nesta etapa." />
              </div>
            )}

            {editable && n <= 4 && (
              <div className="flex flex-wrap items-center justify-end gap-2 border-t border-line pt-4">
                {mgr && (
                  <Modal title={`Prazo da etapa ${n}`} trigger="Alterar prazo" triggerClassName="btn-ghost">
                    <ActionForm action={saveStageDue}>
                      <input type="hidden" name="production_id" value={p.id} /><input type="hidden" name="stage" value={n} />
                      <Field label="Novo prazo" name="due_on" type="date" defaultValue={st.due_on ?? ""} required />
                    </ActionForm>
                  </Modal>
                )}
                {n === 4 && (
                  <Modal title="Solicitar correção" trigger="Solicitar correção" triggerClassName="btn-secondary">
                    <CorrectionForm clients={[client]} team={team} demands={w.demands.filter((d) => d.client_id === p.client_id)}
                      defaults={{ client_id: p.client_id, production_id: p.id, assignee_id: p.designer_id ?? undefined }} />
                  </Modal>
                )}
                <ActionForm action={advanceStage} submit={null} keepOpen footer={
                  <button className="btn-primary">{n === 4 ? <><Send className="size-4" /> Encaminhar para aprovação</> : <><CheckCircle2 className="size-4" /> Concluir etapa</>}</button>
                }>
                  <input type="hidden" name="id" value={p.id} /><input type="hidden" name="stage" value={n} />
                </ActionForm>
              </div>
            )}
          </div>
        )}
      </section>
    );
  }
}
