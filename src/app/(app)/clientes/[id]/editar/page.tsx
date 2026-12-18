import { notFound } from "next/navigation";
import { ClientForm } from "@/components/ClientForm";
import { PageHeader } from "@/components/ui";
import { requireRole } from "@/lib/session";
import { loadWorkspace } from "@/lib/data";
import { isManager, type ClientPrivate } from "@/lib/types";

export const metadata = { title: "Editar cliente" };

export default async function EditClientPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, profile } = await requireRole(["ceo", "gestao", "social"]);
  const w = await loadWorkspace();
  const c = w.clients.find((x) => x.id === id);
  if (!c) notFound();
  const mgr = isManager(profile.role);
  const { data: priv } = mgr ? await supabase.from("client_private").select("*").eq("client_id", id).maybeSingle<ClientPrivate>() : { data: null };
  return (
    <div className="max-w-4xl">
      <PageHeader title={`Editar ${c.company_name}`} />
      <ClientForm client={c} priv={priv} socials={w.profiles.filter((p) => p.role === "social" || isManager(p.role))} canSeePrivate={mgr} />
    </div>
  );
}
