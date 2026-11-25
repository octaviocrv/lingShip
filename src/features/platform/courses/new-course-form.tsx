"use client";

import { useActionState, useState } from "react";
import { Plus } from "lucide-react";
import type { ActionState } from "@/domain/types";
import { ActionFeedback } from "@/components/feedback";
import { Field } from "@/components/ui/form/text-field";
import { Btn, Card, CardHeader } from "../components/ui";
import { createCourseAction } from "./actions";

export const inputClass =
  "h-11 w-full rounded-tile border border-hairline bg-snow/60 px-4 text-[0.9rem] text-ink outline-none transition focus:border-purple/40 focus:bg-card focus:shadow-[0_0_0_4px_rgb(109_63_192/0.1)] aria-[invalid=true]:border-coral-deep";
export const textareaClass = `${inputClass} h-auto resize-y py-3 leading-relaxed`;

/** Botão "Novo curso" que abre o formulário de criação. Ao salvar, abre a tela de montagem. */
export function NewCourse() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Btn onClick={() => setOpen((v) => !v)} aria-expanded={open}>
        <Plus aria-hidden />
        Novo curso
      </Btn>
      {open && (
        <div className="basis-full">
          <NewCourseForm onCancel={() => setOpen(false)} />
        </div>
      )}
    </>
  );
}

function NewCourseForm({ onCancel }: { onCancel: () => void }) {
  const [state, action, pending] = useActionState<ActionState, FormData>(createCourseAction, null);
  const errors = state && !state.ok ? (state.fieldErrors ?? {}) : {};

  return (
    <Card className="mt-2 w-full max-w-2xl text-left">
      <CardHeader title="Novo curso" description="Comece pelo título. Capa, módulos e aulas você adiciona em seguida." />
      <form action={action} noValidate className="space-y-4">
        <Field label="Título do curso" htmlFor="title" error={errors.title}>
          <input id="title" name="title" required autoFocus autoComplete="off" maxLength={140} className={inputClass} aria-invalid={Boolean(errors.title)} aria-describedby={errors.title ? "title-erro" : undefined} />
        </Field>
        <Field label="Descrição (opcional)" htmlFor="description" error={errors.description}>
          <textarea id="description" name="description" rows={3} maxLength={2000} className={textareaClass} />
        </Field>
        <div className="flex flex-wrap items-center gap-3">
          <Btn type="submit" loading={pending}>
            {pending ? "Criando" : "Criar curso"}
          </Btn>
          <Btn variant="ghost" onClick={onCancel} disabled={pending}>
            Cancelar
          </Btn>
        </div>
        <ActionFeedback state={state} />
      </form>
    </Card>
  );
}
