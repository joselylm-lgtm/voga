import { cn } from "@/lib/utils";

export function Logo({ light = false, className }: { light?: boolean; className?: string }) {
  return (
    <div className={cn("select-none", className)}>
      <div className={cn("font-[family-name:var(--font-display)] text-[34px] font-semibold leading-none tracking-[0.18em]", light ? "text-white" : "text-wine-900")}>
        VOGA
      </div>
      <div className={cn("mt-1.5 text-[9.5px] font-medium tracking-[0.32em]", light ? "text-white/60" : "text-ash")}>
        AGENCY MANAGEMENT SYSTEM
      </div>
    </div>
  );
}
