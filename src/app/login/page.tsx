"use client";
import Link from "next/link";
import { useActionState, useState } from "react";
import { useSearchParams } from "next/navigation";
import { signIn } from "@/app/actions/auth";
import { AuthShell } from "@/components/AuthShell";
import { Field, FormMessage, SubmitButton } from "@/components/forms";
import { Suspense } from "react";

function LoginForm() {
  const [state, action] = useActionState(signIn, undefined);
  const [magic, setMagic] = useState(false);
  const params = useSearchParams();
  return (
    <form action={action} className="flex flex-col gap-4">
      {params.get("erro") === "sem-acesso" && <FormMessage state={{ error: "Seu acesso está inativo. Fale com a gestão da agência." }} />}
      <Field label="E-mail" name="email" type="email" autoComplete="email" required />
      {!magic && <Field label="Senha" name="password" type="password" autoComplete="current-password" required />}
      <FormMessage state={state} />
      <SubmitButton pendingText="Entrando…" className="mt-2 h-11">{magic ? "Enviar link de acesso" : "Entrar"}</SubmitButton>
      <button type="button" onClick={() => setMagic(!magic)} className="btn-ghost">
        {magic ? "Entrar com senha" : "Receber link de acesso por e-mail"}
      </button>
      <p className="mt-6 text-center text-sm text-ash">
        Sua agência ainda não usa o VOGA? <Link href="/cadastro" className="font-medium text-wine-800 hover:underline">Criar conta</Link>
      </p>
    </form>
  );
}

export default function LoginPage() {
  return (
    <AuthShell title="Bem-vinda de volta" subtitle="Entre com o e-mail cadastrado pela sua agência.">
      <Suspense><LoginForm /></Suspense>
    </AuthShell>
  );
}
