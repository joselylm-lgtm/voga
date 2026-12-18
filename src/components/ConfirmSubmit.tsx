"use client";
import { useState } from "react";
import { useFormStatus } from "react-dom";
import { cn } from "@/lib/utils";

/** Botão de exclusão em dois cliques, sem diálogos do navegador */
export function ConfirmSubmit({ children, confirm = "Confirmar exclusão", className = "btn-danger btn-sm" }: { children: React.ReactNode; confirm?: string; className?: string }) {
  const [armed, setArmed] = useState(false);
  const { pending } = useFormStatus();
  return armed ? (
    <span className="inline-flex items-center gap-1">
      <button type="submit" disabled={pending} className={cn(className, "bg-wine-700 text-white hover:bg-wine-800")}>{pending ? "Excluindo…" : confirm}</button>
      <button type="button" onClick={() => setArmed(false)} className="btn-ghost btn-sm">Cancelar</button>
    </span>
  ) : (
    <button type="button" onClick={() => setArmed(true)} className={className}>{children}</button>
  );
}
