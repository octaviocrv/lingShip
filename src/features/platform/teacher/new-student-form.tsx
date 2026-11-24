"use client";

import { useActionState, useEffect, useRef } from "react";
import { Plus } from "lucide-react";
import type { ActionState } from "@/domain/types";
import { ActionFeedback } from "@/components/feedback";
import { Field } from "@/components/ui/form/text-field";
import { Btn, Card, CardHeader } from "../components/ui";
import { createStudentAction } from "./actions";

const inputClass =
  "h-11 w-full rounded-tile border border-hairline bg-snow/60 px-4 text-[0.9rem] text-ink outline-none transition focus:border-purple/40 focus:bg-card focus:shadow-[0_0_0_4px_rgb(109_63_192/0.1)] aria-[invalid=true]:border-coral-deep";

/** Cadastro de aluno. Validação no servidor (zod) com a mensagem de cada campo. */
export function NewStudentForm({ onDone }: { onDone: () => void }) {
  const [state, action, pending] = useActionState<ActionState, FormData>(createStudentAction, null);
  const formRef = useRef<HTMLFormElement>(null);
  const errors = state && !state.ok ? (state.fieldErrors ?? {}) : {};

  useEffect(() => {
    if (state?.ok) {
      formRef.current?.reset();
      onDone();
    }
  }, [state, onDone]);

  return (
    <Card className="mb-6">
      <CardHeader title="Novo aluno" icon={Plus} description="O aluno recebe acesso depois, quando você enviar o convite pela ficha dele." />
      <form ref={formRef} action={action} noValidate className="grid gap-4 sm:grid-cols-2">
        <Field label="Nome completo" htmlFor="fullName" error={errors.fullName}>
          <input id="fullName" name="fullName" required autoComplete="off" className={inputClass} aria-invalid={Boolean(errors.fullName)} aria-describedby={errors.fullName ? "fullName-erro" : undefined} />
        </Field>
        <Field label="E-mail (para o convite)" htmlFor="email" error={errors.email}>
          <input id="email" name="email" type="email" autoComplete="off" className={inputClass} aria-invalid={Boolean(errors.email)} aria-describedby={errors.email ? "email-erro" : undefined} />
        </Field>
        <Field label="WhatsApp" htmlFor="phone" error={errors.phone}>
          <input id="phone" name="phone" autoComplete="off" className={inputClass} />
        </Field>
        <Field label="Objetivo com o inglês" htmlFor="goal" error={errors.goal}>
          <input id="goal" name="goal" autoComplete="off" className={inputClass} />
        </Field>
        <label className="flex items-center gap-2.5 text-[0.86rem] text-ink sm:col-span-2">
          <input type="checkbox" name="isMinor" className="size-4 accent-purple" />
          Aluno menor de idade (exige consentimento do responsável antes do convite)
        </label>

        <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
          <Btn type="submit" loading={pending}>
            {pending ? "Salvando" : "Cadastrar aluno"}
          </Btn>
          <Btn type="button" variant="ghost" onClick={onDone} disabled={pending}>
            Cancelar
          </Btn>
        </div>
        <div className="sm:col-span-2">
          <ActionFeedback state={state} />
        </div>
      </form>
    </Card>
  );
}
