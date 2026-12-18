"use client";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Upload } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { registerFile } from "@/app/actions/clients";
import { FOLDERS } from "@/lib/types";

export function FileUploader({ agencyId, clientId, folder, chooseFolder, productionId, stage, demandId, label = "Enviar arquivos" }: {
  agencyId: string; clientId: string; folder?: string; chooseFolder?: boolean;
  productionId?: string; stage?: number; demandId?: string; label?: string;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [dest, setDest] = useState(folder ?? FOLDERS[0]);
  const [status, setStatus] = useState<string>("");
  const router = useRouter();

  async function onFiles(files: FileList | null) {
    if (!files?.length) return;
    const supabase = createClient();
    let ok = 0;
    for (const [i, f] of Array.from(files).entries()) {
      setStatus(`Enviando ${i + 1} de ${files.length}: ${f.name}`);
      const safe = f.name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^\w.\-]+/g, "_");
      const path = `${agencyId}/${clientId}/${crypto.randomUUID()}-${safe}`;
      const { error } = await supabase.storage.from("client-files").upload(path, f, { contentType: f.type || undefined });
      if (error) { setStatus(`Falha ao enviar ${f.name}. Verifique o tamanho e sua permissão.`); continue; }
      const r = await registerFile({ client_id: clientId, folder: dest, name: f.name, storage_path: path, mime: f.type, size: f.size, production_id: productionId ?? null, stage: stage ?? null, demand_id: demandId ?? null });
      if (!r.error) ok++;
    }
    setStatus(ok ? `${ok} arquivo(s) enviado(s).` : status);
    if (input.current) input.current.value = "";
    router.refresh();
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      {chooseFolder && (
        <select value={dest} onChange={(e) => setDest(e.target.value)} className="input h-10 w-auto" aria-label="Pasta de destino">
          {FOLDERS.map((f) => <option key={f}>{f}</option>)}
        </select>
      )}
      <label className="btn-secondary cursor-pointer">
        <Upload className="size-4" strokeWidth={1.6} /> {label}
        <input ref={input} type="file" multiple className="sr-only" onChange={(e) => onFiles(e.target.files)} />
      </label>
      {status && <span className="text-xs text-ash" role="status">{status}</span>}
    </div>
  );
}
