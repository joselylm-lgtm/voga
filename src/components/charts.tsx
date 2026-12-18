import { cn } from "@/lib/utils";

/** Barras verticais: total entregue e parte no prazo */
export function DeliveryBars({ data }: { data: { label: string; total: number; onTime: number }[] }) {
  const max = Math.max(1, ...data.map((d) => d.total));
  return (
    <div>
      <div className="flex h-44 items-end gap-2 sm:gap-3">
        {data.map((d, i) => (
          <div key={i} className="group flex h-full flex-1 flex-col justify-end" title={`${d.label}: ${d.total} entregas, ${d.onTime} no prazo`}>
            <div className="mb-1 text-center text-[11px] font-medium text-ash opacity-0 transition-opacity group-hover:opacity-100">{d.total}</div>
            <div className="relative w-full overflow-hidden rounded-t-md bg-wine-100" style={{ height: `${(d.total / max) * 100}%`, minHeight: d.total ? 4 : 0 }}>
              <div className="absolute inset-x-0 bottom-0 bg-wine-800" style={{ height: d.total ? `${(d.onTime / d.total) * 100}%` : 0 }} />
            </div>
          </div>
        ))}
      </div>
      <div className="mt-2 flex gap-2 sm:gap-3">
        {data.map((d, i) => <div key={i} className="flex-1 truncate text-center text-[11px] text-ash">{d.label}</div>)}
      </div>
      <div className="mt-4 flex gap-4 text-xs text-ash">
        <span className="flex items-center gap-1.5"><i className="size-2.5 rounded-sm bg-wine-800" /> No prazo</span>
        <span className="flex items-center gap-1.5"><i className="size-2.5 rounded-sm bg-wine-100" /> Fora do prazo</span>
      </div>
    </div>
  );
}

/** Barra horizontal com rótulo */
export function HBar({ label, value, max, suffix = "", strong }: { label: React.ReactNode; value: number; max: number; suffix?: string; strong?: boolean }) {
  return (
    <div className="grid grid-cols-[minmax(0,9rem)_1fr_3rem] items-center gap-3 text-sm">
      <div className="truncate text-ink">{label}</div>
      <div className="h-2 rounded-full bg-nude"><div className={cn("h-2 rounded-full", strong ? "bg-wine-800" : "bg-wine-700/60")} style={{ width: `${max ? (value / max) * 100 : 0}%` }} /></div>
      <div className="text-right tabular-nums text-ash">{value}{suffix}</div>
    </div>
  );
}
