"use client";
import { useOptimistic, useTransition } from "react";
import { Check } from "lucide-react";
import { toggleCheck } from "@/app/actions/work";
import { cn } from "@/lib/utils";

export function Checklist({ productionId, stage, items, checked, editable }: {
  productionId: string; stage: number; items: string[]; checked: Record<string, boolean>; editable: boolean;
}) {
  const [state, setState] = useOptimistic(checked, (s, [k, v]: [string, boolean]) => ({ ...s, [k]: v }));
  const [, start] = useTransition();
  const done = items.filter((_, i) => state[`i${i}`]).length;
  return (
    <div>
      <div className="mb-2 text-xs text-ash">{done} de {items.length} atividades</div>
      <ul className="grid gap-1 sm:grid-cols-2">
        {items.map((it, i) => {
          const k = `i${i}`, on = !!state[k];
          return (
            <li key={k}>
              <button type="button" disabled={!editable}
                onClick={() => start(async () => { setState([k, !on]); await toggleCheck(productionId, stage, k, !on); })}
                className={cn("flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left text-sm", editable ? "hover:bg-nude" : "cursor-default")}
                aria-pressed={on}>
                <span className={cn("grid size-5 shrink-0 place-items-center rounded-md border", on ? "border-wine-800 bg-wine-800 text-white" : "border-line bg-white")}>
                  {on && <Check className="size-3.5" strokeWidth={2.5} />}
                </span>
                <span className={cn(on && "text-ash line-through")}>{it}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
