import { ClientForm } from "@/components/ClientForm";
import { PageHeader } from "@/components/ui";
import { requireRole } from "@/lib/session";
import { loadWorkspace } from "@/lib/data";

export const metadata = { title: "Novo cliente" };

export default async function NewClientPage() {
  await requireRole(["ceo", "gestao"]);
  const w = await loadWorkspace();
  return (
    <div className="max-w-4xl">
      <PageHeader title="Novo cliente" subtitle="Cadastre a empresa, o contrato e o escopo mensal. A identidade estratégica e os arquivos vêm depois, na página do cliente." />
      <ClientForm socials={w.profiles.filter((p) => p.role === "social" || p.role === "ceo" || p.role === "gestao")} canSeePrivate />
    </div>
  );
}
