"use client";

import { useActionState, useEffect, useRef } from "react";
import { UserPlus } from "lucide-react";
import type { ActionState } from "@/domain/types";
import { useToast } from "@/components/feedback";
import { cn } from "@/lib/cn";
import { FormDialog } from "../components/form-dialog";
import { field, Label } from "../lessons/modal-ui";
import { createStudentAction } from "./actions";

/**
 * Cadastro de aluno em modal, no visual do "Agendar aula". Validação no servidor (zod) com a
 * mensagem de cada campo. Ao cadastrar, fecha e avisa com o toast padrão. Monte só enquanto aberto.
 */
export function NewStudentForm({ onDone }: { onDone: () => void }) {
  const [state, action, pending] = useActionState<ActionState, FormData>(createStudentAction, null);
  const { toast } = useToast();
  const errors = state && !state.ok ? (state.fieldErrors ?? {}) : {};
  const done = useRef(false);

  useEffect(() => {
    if (state?.ok && !done.current) {
      done.current = true;
      toast({ tone: "success", title: state.message });
      onDone();
    }
  }, [state, onDone, toast]);

  const fieldError = (name: string) =>
    errors[name] ? <p id={`${name}-erro`} role="alert" className="mt-1.5 text-[0.8rem] font-semibold text-[#9a3412]">{errors[name]}</p> : null;
  const aria = (name: string) => ({ "aria-invalid": Boolean(errors[name]) || undefined, "aria-describedby": errors[name] ? `${name}-erro` : undefined });

  return (
    <FormDialog
      title="Novo aluno"
      subtitle="O acesso à plataforma é enviado depois pela Administração Técnica"
      icon={<UserPlus strokeWidth={1.8} />}
      action={action}
      pending={pending}
      onClose={onDone}
      submitLabel="Cadastrar aluno"
      pendingLabel="Salvando"
    >
      <div>
        <Label htmlFor="fullName">Nome completo</Label>
        <input data-autofocus id="fullName" name="fullName" required autoComplete="off" className={cn(field, errors.fullName && "border-coral-deep")} {...aria("fullName")} />
        {fieldError("fullName")}
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <Label htmlFor="email">E-mail de contato</Label>
          <input id="email" name="email" type="email" autoComplete="off" className={cn(field, errors.email && "border-coral-deep")} {...aria("email")} />
          {fieldError("email")}
        </div>
        <div>
          <Label htmlFor="phone">WhatsApp</Label>
          <input id="phone" name="phone" autoComplete="off" className={cn(field, errors.phone && "border-coral-deep")} {...aria("phone")} />
          {fieldError("phone")}
        </div>
      </div>
      <div>
        <Label htmlFor="goal">Objetivo com o inglês</Label>
        <input id="goal" name="goal" autoComplete="off" className={cn(field, errors.goal && "border-coral-deep")} {...aria("goal")} />
        {fieldError("goal")}
      </div>
      <label className="flex items-start gap-3 text-[0.9rem] text-[#241b3a]">
        <input type="checkbox" name="isMinor" className="mt-0.5 size-5 shrink-0 accent-[#5b2bd0]" />
        Aluno menor de idade (exige consentimento do responsável antes do convite)
      </label>
      {state && !state.ok && !Object.keys(errors).length && <p role="alert" className="text-[0.86rem] font-semibold text-[#9a3412]">{state.message}</p>}
    </FormDialog>
  );
}
