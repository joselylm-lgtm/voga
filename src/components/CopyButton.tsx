"use client";
import { useState } from "react";
import { Copy } from "lucide-react";

export function CopyButton({ text, label = "Copiar CSV" }: { text: string; label?: string }) {
  const [done, setDone] = useState(false);
  return (
    <button type="button" className="btn-secondary btn-sm" onClick={async () => {
      try { await navigator.clipboard.writeText(text); setDone(true); setTimeout(() => setDone(false), 2000); } catch { /* sem permissão */ }
    }}><Copy className="size-3.5" /> {done ? "Copiado" : label}</button>
  );
}

export function DownloadCsv({ text, filename }: { text: string; filename: string }) {
  return (
    <a className="btn-secondary btn-sm" download={filename} href={`data:text/csv;charset=utf-8,${encodeURIComponent("\ufeff" + text)}`}>Baixar CSV</a>
  );
}
