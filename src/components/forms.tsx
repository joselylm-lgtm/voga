"use client";
import { useFormStatus } from "react-dom";
import { cn } from "@/lib/utils";

export function SubmitButton({ children, className, pendingText = "Salvando…" }: { children: React.ReactNode; className?: string; pendingText?: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} className={cn("btn-primary", className)}>
      {pending ? pendingText : children}
    </button>
  );
}

export function FormMessage({ state }: { state?: { error?: string; ok?: string } }) {
  if (!state?.error && !state?.ok) return null;
  return (
    <p role="status" className={cn("rounded-xl px-3 py-2 text-sm", state.error ? "bg-wine-50 text-wine-700" : "bg-nude text-wine-900")}>
      {state.error || state.ok}
    </p>
  );
}

type FieldProps = { label: string; name: string; className?: string; hint?: string } & React.InputHTMLAttributes<HTMLInputElement>;
export function Field({ label, name, className, hint, ...rest }: FieldProps) {
  return (
    <label className={cn("field", className)}>
      <span className="label">{label}</span>
      <input name={name} className="input" {...rest} />
      {hint && <span className="text-xs text-ash">{hint}</span>}
    </label>
  );
}
export function TextArea({ label, name, className, ...rest }: { label: string; name: string; className?: string } & React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <label className={cn("field", className)}>
      <span className="label">{label}</span>
      <textarea name={name} className="input" {...rest} />
    </label>
  );
}
export function Select({ label, name, options, className, placeholder, ...rest }: {
  label: string; name: string; options: [string, string][]; className?: string; placeholder?: string;
} & React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <label className={cn("field", className)}>
      <span className="label">{label}</span>
      <select name={name} className="input" {...rest}>
        {placeholder !== undefined && <option value="">{placeholder}</option>}
        {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
    </label>
  );
}
