"use client";
import { createContext, useContext, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

const Ctx = createContext<{ close: () => void }>({ close: () => {} });
export const useModal = () => useContext(Ctx);

export function Modal({ trigger, title, children, wide, defaultOpen, closeHref, triggerClassName = "btn-primary" }: {
  trigger?: React.ReactNode; title: string; children: React.ReactNode; wide?: boolean;
  defaultOpen?: boolean; closeHref?: string; triggerClassName?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(!!defaultOpen);
  const router = useRouter();
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  const close = () => { setOpen(false); if (closeHref) router.replace(closeHref, { scroll: false }); };
  return (
    <Ctx.Provider value={{ close }}>
      {trigger && <button type="button" className={triggerClassName} onClick={() => setOpen(true)}>{trigger}</button>}
      <dialog ref={ref} onClose={() => open && close()} onClick={(e) => e.target === ref.current && close()}
        className={cn("m-auto w-[calc(100%-24px)] rounded-2xl border border-line bg-white p-0 text-ink shadow-[0_24px_80px_-20px_rgba(74,21,41,.35)] backdrop:bg-wine-950/40",
          wide ? "max-w-3xl" : "max-w-xl")}>
        {open && (
          <div className="flex max-h-[88dvh] flex-col">
            <header className="flex items-center justify-between gap-4 border-b border-line px-6 py-4">
              <h2 className="h-display text-2xl">{title}</h2>
              <button type="button" onClick={close} className="grid size-9 place-items-center rounded-lg text-ash hover:bg-nude" aria-label="Fechar"><X className="size-5" /></button>
            </header>
            <div className="overflow-y-auto px-6 py-5">{children}</div>
          </div>
        )}
      </dialog>
    </Ctx.Provider>
  );
}
