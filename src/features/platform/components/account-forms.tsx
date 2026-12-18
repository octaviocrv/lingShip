"use client";

import { useActionState } from "react";
import type { ActionState } from "@/domain/types";
import { ActionFeedback } from "@/components/feedback";
import { Field } from "@/components/ui/form/text-field";
import { Btn } from "./ui";
import { inputClass } from "./form-styles";
import { changeMyPasswordAction, updateMyNameAction } from "../account/actions";

/** Formulários de conta compartilhados: nome e senha servem ao aluno e à equipe. */
export function NameForm({ fullName }: { fullName: string }) {
  const [state, action, pending] = useActionState<ActionState, FormData>(updateMyNameAction, null);
  const errors = state && !state.ok ? (state.fieldErrors ?? {}) : {};
  return (
    <form action={action} noValidate className="space-y-3">
      <Field label="Nome" htmlFor="settings-name" error={errors.fullName}>
        <input id="settings-name" name="fullName" defaultValue={fullName} autoComplete="name" maxLength={120} className={inputClass} aria-invalid={Boolean(errors.fullName)} aria-describedby={errors.fullName ? "settings-name-erro" : undefined} />
      </Field>
      <Btn type="submit" size="sm" disabled={pending}>
        {pending ? "Salvando" : "Salvar nome"}
      </Btn>
      <ActionFeedback state={state} />
    </form>
  );
}

export function PasswordForm() {
  const [state, action, pending] = useActionState<ActionState, FormData>(changeMyPasswordAction, null);
  const errors = state && !state.ok ? (state.fieldErrors ?? {}) : {};
  const field = (name: "current" | "next" | "confirm", label: string, autoComplete: string) => (
    <Field label={label} htmlFor={`settings-${name}`} error={errors[name]}>
      <input
        id={`settings-${name}`}
        name={name}
        type="password"
        required
        autoComplete={autoComplete}
        maxLength={200}
        className={inputClass}
        aria-invalid={Boolean(errors[name])}
        aria-describedby={errors[name] ? `settings-${name}-erro` : undefined}
      />
    </Field>
  );
  return (
    <form key={state?.ok ? "ok" : "form"} action={action} noValidate className="space-y-3">
      {field("current", "Senha atual", "current-password")}
      {field("next", "Nova senha", "new-password")}
      {field("confirm", "Repita a nova senha", "new-password")}
      <Btn type="submit" size="sm" disabled={pending}>
        {pending ? "Trocando" : "Trocar senha"}
      </Btn>
      <ActionFeedback state={state} />
    </form>
  );
}
