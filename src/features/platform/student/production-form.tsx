"use client";

import { useActionState, useEffect, useRef } from "react";
import type { ActionState } from "@/domain/types";
import { productionKindLabel } from "@/domain/types";
import { ActionFeedback } from "@/components/feedback";
import { Field } from "@/components/ui/form/text-field";
import { Btn } from "../components/ui";
import { createProductionAction } from "./actions";

const kinds = ["writing", "speaking", "retelling", "storytelling"] as const;

const fieldClass =
  "w-full rounded-tile border border-hairline bg-snow/60 px-4 text-[0.9rem] text-ink outline-none transition focus:border-purple/40 focus:bg-card focus:shadow-[0_0_0_4px_rgb(109_63_192/0.1)] aria-[invalid=true]:border-coral-deep";

/** Registro de uma produção própria no percurso. Estado de envio, erro e sucesso explícitos. */
export function ProductionForm() {
  const [state, action, pending] = useActionState<ActionState, FormData>(createProductionAction, null);
  const formRef = useRef<HTMLFormElement>(null);
  const error = state && !state.ok ? state.fieldErrors?.content : undefined;

  useEffect(() => {
    if (state?.ok) formRef.current?.reset();
  }, [state]);

  return (
    <form ref={formRef} action={action} noValidate>
      <Field label="Tipo" htmlFor="tipo">
        <select id="tipo" name="kind" defaultValue="writing" className={`${fieldClass} h-11`}>
          {kinds.map((kind) => (
            <option key={kind} value={kind}>
              {productionKindLabel[kind]}
            </option>
          ))}
        </select>
      </Field>

      <Field label="Sua produção" htmlFor="producao" error={error} className="mt-4">
        <textarea
          id="producao"
          name="content"
          rows={6}
          placeholder="Escreva aqui em inglês."
          aria-invalid={Boolean(error)}
          aria-describedby={error ? "producao-erro" : undefined}
          className={`${fieldClass} resize-y py-3`}
        />
      </Field>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <Btn type="submit" loading={pending}>
          {pending ? "Registrando" : "Registrar no meu percurso"}
        </Btn>
      </div>
      {/* o aviso de campo já aparece junto do campo; aqui só sucesso ou falha geral */}
      {(state?.ok || (state && !state.ok && !error)) && <ActionFeedback state={state} className="mt-4" />}
    </form>
  );
}
