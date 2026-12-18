import { Sidebar } from "@/components/Sidebar";
import { navFor } from "@/lib/nav";
import { getSession } from "@/lib/session";
import { ROLE_LABEL } from "@/lib/types";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { supabase, profile, agency } = await getSession();
  const [{ count: corrections }, { count: approvals }] = await Promise.all([
    supabase.from("corrections").select("id", { count: "exact", head: true }).neq("status", "resolvida"),
    supabase.from("productions").select("id", { count: "exact", head: true }).eq("current_stage", 5),
  ]);
  return (
    <div className="min-h-dvh lg:flex">
      <Sidebar
        items={navFor(profile.role)}
        user={{ name: profile.full_name, role: ROLE_LABEL[profile.role] }}
        agency={agency.name}
        badges={{ correcoes: corrections ?? 0, portal: approvals ?? 0 }}
      />
      <main className="min-w-0 flex-1">
        <div className="mx-auto w-full max-w-[1280px] px-4 py-6 sm:px-8 sm:py-10">{children}</div>
      </main>
    </div>
  );
}
