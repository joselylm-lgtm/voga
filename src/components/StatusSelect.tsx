"use client";
import { useTransition } from "react";
import { DEMAND_STATUS_LABEL, type DemandStatus } from "@/lib/types";
import { cn } from "@/lib/utils";

const TONE: Record<DemandStatus, string> = {
  aberta: "bg-nude text-ink", andamento: "bg-wine-100 text-wine-800", revisao: "bg-wine-100 text-wine-800",
  aprovacao: "bg-[#f6e7dc] text-[#8a4b1f]", correcao: "bg-wine-700 text-white", concluida: "bg-[#e7efe8] text-[#2f5b3a]",
};

export function StatusSelect({ id, status, action }: { id: string; status: DemandStatus; action: (fd: FormData) => Promise<void> }) {
  const [pending, start] = useTransition();
  return (
    <select aria-label="Alterar status" value={status} disabled={pending}
      onChange={(e) => { const fd = new FormData(); fd.set("id", id); fd.set("status", e.target.value); start(() => action(fd)); }}
      className={cn("h-7 cursor-pointer rounded-full border-0 px-2.5 text-[12px] font-medium outline-none focus-visible:ring-2 focus-visible:ring-wine-700", TONE[status], pending && "opacity-60")}>
      {Object.entries(DEMAND_STATUS_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
    </select>
  );
}
