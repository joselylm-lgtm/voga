"use client";
import { useActionState, useEffect } from "react";
import { useModal } from "@/components/Modal";
import { FormMessage, SubmitButton } from "@/components/forms";
import type { FormState } from "@/app/actions/auth";
import { cn } from "@/lib/utils";

export function ActionForm({ action, children, submit = "Salvar", className, footer, keepOpen }: {
  action: (s: FormState, fd: FormData) => Promise<FormState>;
  children: React.ReactNode; submit?: string | null; className?: string; footer?: React.ReactNode; keepOpen?: boolean;
}) {
  const [state, formAction] = useActionState(action, undefined);
  const { close } = useModal();
  useEffect(() => { if (state?.ok && !keepOpen) close(); }, [state, keepOpen, close]);
  return (
    <form action={formAction} className={cn("flex flex-col gap-4", className)}>
      {children}
      <FormMessage state={state?.error ? state : keepOpen ? state : undefined} />
      {(submit || footer) && (
        <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
          {footer}
          {submit && <SubmitButton>{submit}</SubmitButton>}
        </div>
      )}
    </form>
  );
}
