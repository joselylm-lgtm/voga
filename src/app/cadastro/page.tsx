"use client";
import Link from "next/link";
import { useActionState } from "react";
import { signUp } from "@/app/actions/auth";
import { AuthShell } from "@/components/AuthShell";
import { Field, FormMessage, SubmitButton } from "@/components/forms";

export default function SignUpPage() {
  const [state, action] = useActionState(signUp, undefined);
  return (
    <AuthShell title="Criar sua agência" subtitle="Você será a CEO e poderá convidar sua equipe e seus clientes.">
      <form action={action} className="flex flex-col gap-4">
        <Field label="Nome da agência" name="agency_name" required />
        <Field label="Seu nome" name="full_name" autoComplete="name" required />
        <Field label="E-mail" name="email" type="email" autoComplete="email" required />
        <Field label="Senha" name="password" type="password" autoComplete="new-password" minLength={8} required hint="Mínimo de 8 caracteres." />
        <FormMessage state={state} />
        <SubmitButton pendingText="Criando…" className="mt-2 h-11">Criar conta</SubmitButton>
        <p className="mt-4 text-center text-sm text-ash">
          Recebeu um convite? Use o mesmo e-mail do convite aqui ou <Link href="/login" className="font-medium text-wine-800 hover:underline">entre</Link>.
        </p>
      </form>
    </AuthShell>
  );
}
