import Link from "next/link";
import { Plus } from "lucide-react";
import { loadWorkspace } from "@/lib/data";
import { clientHealth } from "@/lib/metrics";
import { CONTRACT_LABEL, isManager, type ContractStatus } from "@/lib/types";
import { Avatar, Badge, Empty, PageHeader, StageDots } from "@/components/ui";
import { FilterBar } from "@/components/FilterBar";
import { requireRole } from "@/lib/session";
import { rolesFor } from "@/lib/nav";

export const metadata = { title: "Clientes" };

export default async function ClientsPage({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  await requireRole(rolesFor("clientes"));
  const sp = await searchParams;
  const w = await loadWorkspace();
  const q = (sp.q ?? "").toLowerCase();
  const segments = [...new Set(w.clients.map((c) => c.segment).filter(Boolean))] as string[];
  const list = w.clients.filter((c) =>
    (!q || [c.company_name, c.contact_name, c.segment, c.instagram].some((v) => v?.toLowerCase().includes(q))) &&
    (!sp.status || c.contract_status === sp.status) &&
    (!sp.segmento || c.segment === sp.segmento) &&
    (!sp.social || c.social_media_id === sp.social));
  const socials = w.profiles.filter((p) => p.role === "social" || isManager(p.role));
  const nameOf = (id: string | null) => w.profiles.find((p) => p.id === id)?.full_name ?? "Sem social media";

  return (
    <>
      <PageHeader title="Clientes" subtitle={`${w.clients.filter((c) => c.contract_status === "ativo").length} ativos de ${w.clients.length} cadastrados.`}
        actions={isManager(w.me.role) && <Link href="/clientes/novo" className="btn-primary"><Plus className="size-4" /> Novo cliente</Link>} />
      <FilterBar search="Empresa, responsável, segmento"
        selects={[
          { name: "status", label: "Todos os status", options: Object.entries(CONTRACT_LABEL) },
          { name: "segmento", label: "Todos os segmentos", options: segments.map((s) => [s, s]) },
          { name: "social", label: "Toda a equipe", options: socials.map((p) => [p.id, p.full_name]) },
        ]} />
      {list.length === 0 ? <Empty>{w.clients.length ? "Nenhum cliente com esses filtros." : "Nenhum cliente cadastrado ainda."}</Empty> : (
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {list.map((c) => {
            const h = clientHealth(w, c.id);
            return (
              <li key={c.id}>
                <Link href={`/clientes/${c.id}`} className="card card-pad flex h-full flex-col gap-4 transition-colors hover:border-wine-100">
                  <div className="flex items-start gap-3">
                    <Avatar name={c.company_name} size={44} />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[16px] font-semibold text-wine-900">{c.company_name}</div>
                      <div className="truncate text-sm text-ash">{c.segment || "Sem segmento"}</div>
                    </div>
                    <Badge tone={c.contract_status === "ativo" ? "wine" : "mute"}>{CONTRACT_LABEL[c.contract_status as ContractStatus]}</Badge>
                  </div>
                  <div className="grid grid-cols-4 gap-2 text-center">
                    {[["Cards", c.monthly_cards], ["Vídeos", c.monthly_videos], ["Stories", c.monthly_stories], ["Gravações", c.monthly_recordings]].map(([l, v]) => (
                      <div key={l as string} className="rounded-lg bg-nude/70 py-2"><div className="font-semibold text-wine-900">{v}</div><div className="text-[11px] text-ash">{l}</div></div>
                    ))}
                  </div>
                  <div className="mt-auto flex items-center justify-between gap-2 border-t border-line pt-3 text-sm">
                    <span className="truncate text-ash">{nameOf(c.social_media_id)}</span>
                    <span className="flex items-center gap-2">{h.prod && <StageDots current={h.prod.current_stage} />}<Badge tone={h.tone}>{h.label}</Badge></span>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
