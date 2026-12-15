"use client";

import { useActionState, useState } from "react";
import { GraduationCap, Plus } from "lucide-react";
import type { ActionState } from "@/domain/types";
import { ActionFeedback } from "@/components/feedback";
import { cn } from "@/lib/cn";
import { Btn } from "../components/ui";
import { FormDialog } from "../components/form-dialog";
import { field, Label } from "../lessons/modal-ui";
import { createCourseAction } from "./actions";

/** Botão "Novo curso" que abre o modal de criação. Ao salvar, abre a tela de montagem. */
export function NewCourse() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Btn onClick={() => setOpen(true)} aria-haspopup="dialog">
        <Plus aria-hidden />
        Novo curso
      </Btn>
      {open && <NewCourseDialog onClose={() => setOpen(false)} />}
    </>
  );
}

function NewCourseDialog({ onClose }: { onClose: () => void }) {
  const [state, action, pending] = useActionState<ActionState, FormData>(createCourseAction, null);
  const errors = state && !state.ok ? (state.fieldErrors ?? {}) : {};

  return (
    <FormDialog
      title="Novo curso"
      subtitle="Capa, módulos e aulas você adiciona em seguida"
      icon={<GraduationCap strokeWidth={1.8} />}
      action={action}
      pending={pending}
      onClose={onClose}
      submitLabel="Criar curso"
      pendingLabel="Criando"
    >
      <div>
        <Label htmlFor="title">Título do curso</Label>
        <input
          data-autofocus
          id="title"
          name="title"
          required
          autoComplete="off"
          maxLength={140}
          className={cn(field, errors.title && "border-coral-deep")}
          aria-invalid={Boolean(errors.title) || undefined}
          aria-describedby={errors.title ? "title-erro" : undefined}
        />
        {errors.title && <p id="title-erro" role="alert" className="mt-1.5 text-[0.8rem] font-semibold text-[#9a3412]">{errors.title}</p>}
      </div>

      <div>
        <Label htmlFor="description">Descrição (opcional)</Label>
        <textarea
          id="description"
          name="description"
          rows={3}
          maxLength={2000}
          className={cn(field, "h-auto min-h-[88px] resize-y py-2.5 leading-relaxed", errors.description && "border-coral-deep")}
          aria-invalid={Boolean(errors.description) || undefined}
          aria-describedby={errors.description ? "description-erro" : undefined}
        />
        {errors.description && <p id="description-erro" role="alert" className="mt-1.5 text-[0.8rem] font-semibold text-[#9a3412]">{errors.description}</p>}
      </div>

      <ActionFeedback state={state} />
    </FormDialog>
  );
}
