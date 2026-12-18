"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import {
  BarChart3, Building2, CalendarDays, ClipboardList, Eye, Layers, LayoutGrid, LogOut, Menu, PenLine, Settings, Target, Users, X,
} from "lucide-react";
import { Logo } from "@/components/Logo";
import { signOut } from "@/app/actions/auth";
import type { NavKey } from "@/lib/nav";
import { cn, initials } from "@/lib/utils";

const ICONS: Record<NavKey, React.ComponentType<{ className?: string; strokeWidth?: number }>> = {
  dashboard: LayoutGrid, clientes: Building2, demandas: ClipboardList, producao: Layers, correcoes: PenLine,
  equipe: Users, metas: Target, calendario: CalendarDays, relatorios: BarChart3, portal: Eye, configuracoes: Settings,
};

export function Sidebar({ items, user, agency, badges }: {
  items: { key: NavKey; label: string }[];
  user: { name: string; role: string };
  agency: string;
  badges: Partial<Record<NavKey, number>>;
}) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const nav = (
    <nav className="flex flex-1 flex-col gap-0.5 overflow-y-auto px-3" aria-label="Menu principal">
      {items.map(({ key, label }) => {
        const Icon = ICONS[key];
        const active = path === `/${key}` || path.startsWith(`/${key}/`);
        return (
          <Link key={key} href={`/${key}`} onClick={() => setOpen(false)} aria-current={active ? "page" : undefined}
            className={cn("group flex h-10 items-center gap-3 rounded-xl px-3 text-[14px] transition-colors",
              active ? "bg-white/12 text-white" : "text-white/65 hover:bg-white/6 hover:text-white")}>
            <Icon className="size-[18px] shrink-0" strokeWidth={1.6} />
            <span className="flex-1 truncate">{label}</span>
            {!!badges[key] && <span className="rounded-full bg-white/15 px-2 text-[11px] font-medium text-white">{badges[key]}</span>}
          </Link>
        );
      })}
    </nav>
  );
  const footer = (
    <div className="m-3 flex items-center gap-3 rounded-xl bg-white/6 p-3">
      <div className="grid size-9 shrink-0 place-items-center rounded-full bg-nude text-[13px] font-semibold text-wine-900">{initials(user.name)}</div>
      <div className="min-w-0 flex-1">
        <div className="truncate text-sm font-medium text-white">{user.name || "Sem nome"}</div>
        <div className="truncate text-xs text-white/55">{user.role} · {agency}</div>
      </div>
      <form action={signOut}>
        <button className="grid size-8 place-items-center rounded-lg text-white/60 hover:bg-white/10 hover:text-white" aria-label="Sair" title="Sair">
          <LogOut className="size-4" strokeWidth={1.6} />
        </button>
      </form>
    </div>
  );

  return (
    <>
      {/* Barra superior no celular */}
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between bg-wine-900 px-4 lg:hidden">
        <Link href="/" className="font-[family-name:var(--font-display)] text-2xl font-semibold tracking-[0.18em] text-white">VOGA</Link>
        <button onClick={() => setOpen(true)} className="grid size-10 place-items-center rounded-lg text-white" aria-label="Abrir menu">
          <Menu className="size-5" />
        </button>
      </header>
      {open && <div className="fixed inset-0 z-40 bg-black/40 lg:hidden" onClick={() => setOpen(false)} />}
      <aside className={cn(
        "fixed inset-y-0 left-0 z-50 flex w-[264px] flex-col bg-wine-900 transition-transform lg:sticky lg:top-0 lg:h-dvh lg:translate-x-0",
        open ? "translate-x-0" : "-translate-x-full",
      )}>
        <div className="flex items-start justify-between px-6 pb-8 pt-7">
          <Logo light />
          <button onClick={() => setOpen(false)} className="text-white/70 lg:hidden" aria-label="Fechar menu"><X className="size-5" /></button>
        </div>
        {nav}
        {footer}
      </aside>
    </>
  );
}
