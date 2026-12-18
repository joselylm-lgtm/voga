"use client";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { Search } from "lucide-react";

export function FilterBar({ search = true, selects = [], toggles = [] }: {
  search?: boolean | string;
  selects?: { name: string; label: string; options: [string, string][] }[];
  toggles?: { name: string; label: string }[];
}) {
  const router = useRouter();
  const path = usePathname();
  const params = useSearchParams();
  const [q, setQ] = useState(params.get("q") ?? "");
  const set = (k: string, v: string) => {
    const p = new URLSearchParams(params.toString());
    if (v) p.set(k, v); else p.delete(k);
    p.delete("abrir");
    router.replace(`${path}?${p.toString()}`, { scroll: false });
  };
  useEffect(() => {
    const id = setTimeout(() => { if ((params.get("q") ?? "") !== q) set("q", q); }, 250);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);
  return (
    <div className="mb-5 flex flex-wrap items-center gap-2">
      {search && (
        <label className="relative min-w-[200px] flex-1 sm:max-w-xs">
          <span className="sr-only">Pesquisar</span>
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ash" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={typeof search === "string" ? search : "Pesquisar"} className="input h-10 pl-9" />
        </label>
      )}
      {selects.map((s) => (
        <label key={s.name} className="min-w-[150px]">
          <span className="sr-only">{s.label}</span>
          <select value={params.get(s.name) ?? ""} onChange={(e) => set(s.name, e.target.value)} className="input h-10">
            <option value="">{s.label}</option>
            {s.options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </label>
      ))}
      {toggles.map((t) => (
        <button key={t.name} type="button" onClick={() => set(t.name, params.get(t.name) ? "" : "1")}
          className={params.get(t.name) ? "btn-primary h-10" : "btn-secondary h-10"} aria-pressed={!!params.get(t.name)}>
          {t.label}
        </button>
      ))}
    </div>
  );
}
