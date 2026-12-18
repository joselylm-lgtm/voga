import Link from "next/link";
import type { DemandStatus } from "@/lib/types";
import { DEMAND_STATUS_LABEL } from "@/lib/types";
import { cn, initials, relDue } from "@/lib/utils";

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: React.ReactNode; actions?: React.ReactNode }) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <h1 className="h-display text-[34px] leading-[1.05] sm:text-[42px]">{title}</h1>
        {subtitle && <p className="mt-2 max-w-2xl text-[15px] text-ash">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export type Tone = "neutral" | "wine" | "late" | "warn" | "ok" | "mute";
const TONES: Record<Tone, string> = {
  neutral: "bg-nude text-ink",
  wine: "bg-wine-100 text-wine-800",
  late: "bg-wine-700 text-white",
  warn: "bg-[#f6e7dc] text-[#8a4b1f]",
  ok: "bg-[#e7efe8] text-[#2f5b3a]",
  mute: "bg-transparent text-ash ring-1 ring-line",
};
export function Badge({ tone = "neutral", children, className }: { tone?: Tone; children: React.ReactNode; className?: string }) {
  return <span className={cn("badge", TONES[tone], className)}>{children}</span>;
}

const DS_TONE: Record<DemandStatus, Tone> = { aberta: "neutral", andamento: "wine", revisao: "wine", aprovacao: "warn", correcao: "late", concluida: "ok" };
export function DemandStatusBadge({ status }: { status: DemandStatus }) {
  return <Badge tone={DS_TONE[status]}>{DEMAND_STATUS_LABEL[status]}</Badge>;
}
export function DueBadge({ due, done }: { due?: string | null; done?: boolean }) {
  const r = relDue(due, done);
  return <Badge tone={r.tone}>{r.label}</Badge>;
}

export function Kpi({ label, value, hint, tone, href }: { label: string; value: React.ReactNode; hint?: string; tone?: "alert"; href?: string }) {
  const body = (
    <>
      <div className="label">{label}</div>
      <div className={cn("mt-2 font-[family-name:var(--font-display)] text-[38px] font-semibold leading-none", tone === "alert" ? "text-wine-700" : "text-wine-900")}>{value}</div>
      {hint && <div className="mt-2 text-xs text-ash">{hint}</div>}
    </>
  );
  const cls = cn("card block p-4 sm:p-5", href && "transition-colors hover:border-wine-100 hover:bg-wine-50/40", tone === "alert" && "border-wine-100");
  return href ? <Link href={href} className={cls}>{body}</Link> : <div className={cls}>{body}</div>;
}

export function Progress({ value, className, tone = "wine" }: { value: number; className?: string; tone?: "wine" | "light" }) {
  return (
    <div className={cn("h-1.5 w-full overflow-hidden rounded-full", tone === "light" ? "bg-white/20" : "bg-nude", className)} role="progressbar" aria-valuenow={Math.round(value)} aria-valuemin={0} aria-valuemax={100}>
      <div className={cn("h-full rounded-full", tone === "light" ? "bg-white" : "bg-wine-800")} style={{ width: `${Math.max(0, Math.min(100, value))}%` }} />
    </div>
  );
}

export function Avatar({ name, size = 32, className }: { name?: string | null; size?: number; className?: string }) {
  return (
    <span className={cn("inline-grid shrink-0 place-items-center rounded-full bg-wine-100 font-semibold text-wine-800", className)}
      style={{ width: size, height: size, fontSize: size * 0.38 }} title={name ?? undefined}>
      {initials(name)}
    </span>
  );
}

export function Section({ title, action, children, className }: { title: string; action?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={cn("card card-pad min-w-0", className)}>
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="text-[15px] font-semibold text-wine-900">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

export function Empty({ children }: { children: React.ReactNode }) {
  return <div className="rounded-xl border border-dashed border-line px-4 py-8 text-center text-sm text-ash">{children}</div>;
}

export function StageDots({ current, size = "sm" }: { current: number; size?: "sm" | "lg" }) {
  return (
    <div className="flex items-center gap-1" aria-label={`Etapa ${Math.min(current, 5)} de 5`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <span key={n} className={cn("rounded-full", size === "lg" ? "h-2 w-10" : "h-1.5 w-5",
          n < current ? "bg-wine-800" : n === current ? "bg-wine-700/50" : "bg-nude")} />
      ))}
    </div>
  );
}
