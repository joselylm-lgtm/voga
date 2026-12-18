import Link from "next/link";
import { notFound } from "next/navigation";
import { AtSign, Globe, Mail, MapPin, Pencil, Phone } from "lucide-react";
import { loadWorkspace } from "@/lib/data";
import { requireRole } from "@/lib/session";
import { clientHealth, stageOf } from "@/lib/metrics";
import {
  CONTRACT_LABEL, FOLDERS, STRATEGY_FIELDS, TYPE_LABEL, isManager, isStaff,
  type Activity, type ClientFile, type ClientPrivate,
} from "@/lib/types";
import { brl, cn, fmtDate, fmtDateTime, fmtMonth } from "@/lib/utils";
import { Avatar, Badge, DemandStatusBadge, DueBadge, Empty, PageHeader, Section, StageDots } from "@/components/ui";
import { Modal } from "@/components/Modal";
import { ActionForm } from "@/components/ActionForm";
import { TextArea } from "@/components/forms";
import { FileUploader } from "@/components/FileUploader";
import { FileList } from "@/components/FileList";
import { ConfirmSubmit } from "@/components/ConfirmSubmit";
import { deleteClient, saveStrategy } from "@/app/actions/clients";
import { STAGES } from "@/lib/types";
import { rolesFor } from "@/lib/nav";

const TABS = [["geral", "Cadastro"], ["estrategia", "Identidade estratégica"], ["arquivos", "Arquivos"], ["demandas", "Demandas"], ["producao", "Produção"], ["historico", "Histórico"]] as const;

export default async function ClientPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string>> }) {
  const { id } = await params;
  const sp = await searchParams;
  const { supabase, profile, agency, user } = await requireRole(rolesFor("clientes"));
  const w = await loadWorkspace();
  const c = w.clients.find((x) => x.id === id);
  if (!c) notFound();
  const tab = TABS.some(([k]) => k === sp.tab) ? sp.tab : "geral";
  const mgr = isManager(profile.role);
  const canEdit = mgr || (profile.role === "social" && c.social_media_id === profile.id);
  const h = clientHealth(w, c.id);
  const nameOf = (pid: string | null) => w.profiles.find((p) => p.id === pid)?.full_name ?? "—";

  return (
    <>
      <div className="mb-2 text-sm text-ash"><Link href="/clientes" className="hover:text-wine-800">Clientes</Link> / {c.company_name}</div>
      <PageHeader
        title={c.company_name}
        subtitle={<span className="flex flex-wrap items-center gap-2">
          <Badge tone={c.contract_status === "ativo" ? "wine" : "mute"}>{CONTRACT_LABEL[c.contract_status]}</Badge>
          <Badge tone={h.tone}>{h.label}</Badge>
          <span>{c.segment || "Sem segmento"} · Social media: {nameOf(c.social_media_id)}</span>
        </span>}
        actions={canEdit && <Link href={`/clientes/${c.id}/editar`} className="btn-secondary"><Pencil className="size-4" /> Editar cadastro</Link>}
      />

      <nav className="mb-6 flex gap-6 overflow-x-auto border-b border-line" aria-label="Seções do cliente">
        {TABS.map(([k, l]) => (
          <Link key={k} href={`/clientes/${c.id}?tab=${k}`} scroll={false} className={cn("tab", tab === k && "tab-active")} aria-current={tab === k ? "page" : undefined}>{l}</Link>
        ))}
      </nav>

      {tab === "geral" && <Overview />}
      {tab === "estrategia" && <StrategyTab />}
      {tab === "arquivos" && <FilesTab />}
      {tab === "demandas" && <DemandsTab />}
      {tab === "producao" && <ProductionTab />}
      {tab === "historico" && <HistoryTab />}
    </>
  );

  async function Overview() {
    const { data: priv } = mgr ? await supabase.from("client_private").select("*").eq("client_id", c!.id).maybeSingle<ClientPrivate>() : { data: null };
    const contact: [React.ComponentType<{ className?: string }>, string | null, string?][] = [
      [Phone, c!.phone, c!.phone ? `tel:${c!.phone}` : undefined],
      [Phone, c!.whatsapp && `WhatsApp ${c!.whatsapp}`, c!.whatsapp ? `https://wa.me/${c!.whatsapp.replace(/\D/g, "")}` : undefined],
      [Mail, c!.email, c!.email ? `mailto:${c!.email}` : undefined],
      [Globe, c!.website, c!.website?.startsWith("http") ? c!.website : undefined],
      [AtSign, c!.instagram && `Instagram ${c!.instagram}`, c!.instagram ? `https://instagram.com/${c!.instagram.replace("@", "")}` : undefined],
      [AtSign, c!.facebook && `Facebook ${c!.facebook}`],
      [AtSign, c!.tiktok && `TikTok ${c!.tiktok}`, c!.tiktok ? `https://tiktok.com/@${c!.tiktok.replace("@", "")}` : undefined],
      [MapPin, c!.address],
    ];
    return (
      <div className="grid gap-6 xl:grid-cols-[1fr_1fr]">
        <Section title="Contato">
          <dl className="mb-4 grid grid-cols-2 gap-4 text-sm">
            <div><dt className="label">Responsável</dt><dd className="mt-1">{c!.contact_name || "—"}</dd></div>
            <div><dt className="label">Início do contrato</dt><dd className="mt-1">{fmtDate(c!.contract_start, { day: "2-digit", month: "long", year: "numeric" })}</dd></div>
          </dl>
          <ul className="flex flex-col gap-2 text-sm">
            {contact.filter(([, v]) => v).map(([Icon, v, href], i) => (
              <li key={i} className="flex items-center gap-3"><Icon className="size-4 shrink-0 text-ash" />
                {href ? <a href={href} target="_blank" rel="noreferrer" className="truncate hover:text-wine-800 hover:underline">{v}</a> : <span className="truncate">{v}</span>}
              </li>
            ))}
          </ul>
        </Section>
        <Section title="Escopo e serviços">
          <div className="grid grid-cols-4 gap-2 text-center">
            {[["Cards", c!.monthly_cards], ["Vídeos", c!.monthly_videos], ["Stories", c!.monthly_stories], ["Gravações", c!.monthly_recordings]].map(([l, v]) => (
              <div key={l as string} className="rounded-xl bg-nude/70 py-3"><div className="font-[family-name:var(--font-display)] text-3xl font-semibold text-wine-900">{v}</div><div className="text-xs text-ash">{l}/mês</div></div>
            ))}
          </div>
          <div className="mt-4 flex flex-wrap gap-2">{c!.services.length ? c!.services.map((s) => <Badge key={s} tone="wine">{s}</Badge>) : <span className="text-sm text-ash">Nenhum serviço marcado.</span>}</div>
        </Section>
        {mgr && (
          <Section title="Financeiro e notas internas" className="xl:col-span-2">
            <div className="grid gap-4 sm:grid-cols-[12rem_1fr]">
              <div><div className="label">Valor mensal</div><div className="mt-1 font-[family-name:var(--font-display)] text-3xl font-semibold text-wine-900">{brl(priv?.monthly_fee)}</div></div>
              <div><div className="label">Observações internas</div><p className="mt-1 whitespace-pre-wrap text-sm">{priv?.internal_notes || "—"}</p></div>
            </div>
            <form action={deleteClient} className="mt-6 border-t border-line pt-4">
              <input type="hidden" name="id" value={c!.id} />
              <ConfirmSubmit confirm="Excluir cliente e todos os dados">Excluir cliente</ConfirmSubmit>
            </form>
          </Section>
        )}
      </div>
    );
  }

  function StrategyTab() {
    const s = c!.strategy ?? {};
    const filled = STRATEGY_FIELDS.filter(([k]) => s[k]).length;
    return (
      <>
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-ash">{filled} de {STRATEGY_FIELDS.length} campos preenchidos. A equipe de produção vê esta página para criar no tom certo.</p>
          {canEdit && (
            <Modal title="Identidade estratégica" trigger={<><Pencil className="size-4" /> Editar identidade</>} wide>
              <ActionForm action={saveStrategy}>
                <input type="hidden" name="id" value={c!.id} />
                <div className="grid gap-4 sm:grid-cols-2">
                  {STRATEGY_FIELDS.map(([k, l]) => <TextArea key={k} label={l} name={k} defaultValue={s[k] ?? ""} rows={3} />)}
                </div>
              </ActionForm>
            </Modal>
          )}
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          {STRATEGY_FIELDS.map(([k, l]) => (
            <div key={k} className="card card-pad">
              <div className="label mb-2">{l}</div>
              <p className={cn("whitespace-pre-wrap text-[15px] leading-relaxed", !s[k] && "text-ash")}>{s[k] || "Ainda não definido."}</p>
            </div>
          ))}
        </div>
      </>
    );
  }

  async function FilesTab() {
    const { data } = await supabase.from("client_files").select("*").eq("client_id", c!.id).order("created_at", { ascending: false });
    const files = (data ?? []) as ClientFile[];
    const folder = FOLDERS.includes(sp.pasta) ? sp.pasta : "";
    const shown = folder ? files.filter((f) => f.folder === folder) : files;
    return (
      <>
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            <Link href={`/clientes/${c!.id}?tab=arquivos`} scroll={false} className={cn("badge h-8 px-3 text-[13px]", !folder ? "bg-wine-900 text-white" : "bg-white ring-1 ring-line")}>Todos · {files.length}</Link>
            {FOLDERS.map((f) => {
              const n = files.filter((x) => x.folder === f).length;
              return <Link key={f} href={`/clientes/${c!.id}?tab=arquivos&pasta=${encodeURIComponent(f)}`} scroll={false}
                className={cn("badge h-8 px-3 text-[13px]", folder === f ? "bg-wine-900 text-white" : "bg-white ring-1 ring-line", !n && folder !== f && "text-ash")}>{f} · {n}</Link>;
            })}
          </div>
          {isStaff(profile.role) && <FileUploader agencyId={agency.id} clientId={c!.id} folder={folder || "Arquivos diversos"} chooseFolder />}
        </div>
        <FileList files={shown} profiles={w.profiles} canDelete={(f) => mgr || f.uploaded_by === user.id} empty={folder ? `Nada em ${folder} ainda.` : "Nenhum arquivo enviado para este cliente."} />
      </>
    );
  }

  function DemandsTab() {
    const list = w.demands.filter((d) => d.client_id === c!.id);
    return (
      <Section title={`Demandas · ${list.length}`} action={<Link href={`/demandas?cliente=${c!.id}`} className="btn-ghost btn-sm">Abrir em Demandas</Link>}>
        {list.length === 0 ? <Empty>Nenhuma demanda para este cliente.</Empty> : (
          <div className="-mx-2 overflow-x-auto">
            <table className="table min-w-[600px]">
              <thead><tr><th>Demanda</th><th>Tipo</th><th>Responsável</th><th>Prazo</th><th>Status</th></tr></thead>
              <tbody>{list.map((d) => (
                <tr key={d.id}>
                  <td><Link href={`/demandas?abrir=${d.id}`} className="font-medium hover:text-wine-800">{d.title}</Link></td>
                  <td className="text-ash">{TYPE_LABEL[d.type]}</td>
                  <td>{nameOf(d.assignee_id)}</td>
                  <td><DueBadge due={d.due_date} done={d.status === "concluida"} /></td>
                  <td><DemandStatusBadge status={d.status} /></td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        )}
      </Section>
    );
  }

  function ProductionTab() {
    const list = w.productions.filter((p) => p.client_id === c!.id);
    return (
      <Section title="Produções mensais" action={canEdit && <Link href={`/producao?novo=${c!.id}`} className="btn-primary btn-sm">Nova produção</Link>}>
        {list.length === 0 ? <Empty>Nenhuma produção mensal criada.</Empty> : (
          <ul className="divide-y divide-line">
            {list.map((p) => (
              <li key={p.id}>
                <Link href={`/producao/${p.id}`} className="flex flex-wrap items-center gap-4 py-3 hover:opacity-80">
                  <span className="w-40 font-medium">{fmtMonth(p.month)}</span>
                  <StageDots current={p.current_stage} />
                  <span className="flex-1 text-sm text-ash">{p.current_stage <= 5 ? STAGES[p.current_stage - 1].name : "Pronto para publicação"}</span>
                  {p.current_stage <= 4 && <DueBadge due={stageOf(w, p)?.due_on} />}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Section>
    );
  }

  async function HistoryTab() {
    const { data } = await supabase.from("activity_log").select("*").eq("client_id", c!.id).order("created_at", { ascending: false }).limit(200);
    const rows = (data ?? []) as Activity[];
    return (
      <Section title="Histórico do cliente" action={<span className="text-xs text-ash">Registrado automaticamente</span>}>
        {rows.length === 0 ? <Empty>Sem registros ainda.</Empty> : (
          <ol className="relative ml-3 border-l border-line">
            {rows.map((r) => (
              <li key={r.id} className="mb-5 ml-5">
                <span className="absolute -left-[5px] mt-1.5 size-2.5 rounded-full bg-wine-800 ring-4 ring-canvas" />
                <div className="flex flex-wrap items-baseline gap-x-2 text-sm"><span className="font-medium">{r.action}</span><span className="text-ash">{r.details}</span></div>
                <div className="mt-0.5 flex items-center gap-2 text-xs text-ash">
                  {r.actor_id && <><Avatar name={nameOf(r.actor_id)} size={18} />{nameOf(r.actor_id)} ·</>} {fmtDateTime(r.created_at)}
                </div>
              </li>
            ))}
          </ol>
        )}
      </Section>
    );
  }
}
