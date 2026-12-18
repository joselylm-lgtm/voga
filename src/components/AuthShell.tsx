import { Logo } from "@/components/Logo";

export function AuthShell({ title, subtitle, children }: { title: string; subtitle: string; children: React.ReactNode }) {
  return (
    <main className="grid min-h-dvh lg:grid-cols-[1.05fr_1fr]">
      <section className="relative hidden flex-col justify-between overflow-hidden bg-wine-900 p-12 text-white lg:flex">
        <Logo light />
        <div className="max-w-md">
          <p className="font-[family-name:var(--font-display)] text-[44px] font-medium leading-[1.05]">
            A operação inteira da agência, em um só lugar.
          </p>
          <p className="mt-5 text-[15px] leading-relaxed text-white/70">
            Clientes, planejamento, produção, correções, prazos, metas e aprovações — com cada pessoa vendo exatamente o que precisa.
          </p>
        </div>
        <div className="grid grid-cols-4 gap-2 text-[11px] text-white/60">
          {["Planejamento", "Produção", "Edição", "Aprovação"].map((s, i) => (
            <div key={s}>
              <div className="mb-2 h-1 rounded-full bg-white/15"><div className="h-1 rounded-full bg-white/70" style={{ width: `${100 - i * 22}%` }} /></div>
              {s}
            </div>
          ))}
        </div>
        <div aria-hidden className="pointer-events-none absolute -right-40 -top-40 size-[520px] rounded-full border border-white/10" />
        <div aria-hidden className="pointer-events-none absolute -right-20 -top-20 size-[360px] rounded-full border border-white/10" />
      </section>
      <section className="flex items-center justify-center px-5 py-12">
        <div className="w-full max-w-sm">
          <Logo className="mb-10 lg:hidden" />
          <h1 className="h-display text-[34px] leading-tight">{title}</h1>
          <p className="mb-8 mt-2 text-sm text-ash">{subtitle}</p>
          {children}
        </div>
      </section>
    </main>
  );
}
