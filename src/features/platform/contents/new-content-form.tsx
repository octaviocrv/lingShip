"use client";

import { useActionState, useState } from "react";
import { ClipboardList, FilePlus2, FolderOpen, Plus } from "lucide-react";
import type { ActionState } from "@/domain/types";
import { ActionFeedback } from "@/components/feedback";
import { cn } from "@/lib/cn";
import { Btn } from "../components/ui";
import { FormDialog } from "../components/form-dialog";
import { field, Label } from "../lessons/modal-ui";
import { createContentAction } from "./actions";

const types = [
  { id: "material", label: "Material", hint: "Arquivo ou link para consulta (PDF, áudio, leitura)", icon: FolderOpen },
  { id: "activity", label: "Tarefa", hint: "Para o aluno fazer e entregar", icon: ClipboardList },
] as const;

/** "Novo conteúdo": botão que abre o modal para escolher o tipo e dar o título (nasce como rascunho). */
export function NewContent({ studentId }: { studentId?: string } = {}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Btn onClick={() => setOpen(true)} aria-haspopup="dialog">
        <Plus aria-hidden />
        Novo conteúdo
      </Btn>
      {open && <NewContentDialog studentId={studentId} onClose={() => setOpen(false)} />}
    </>
  );
}

/** Modal do "Novo conteúdo". Ao criar, a ação leva direto para a tela de edição do conteúdo. */
function NewContentDialog({ onClose, studentId }: { onClose: () => void; studentId?: string }) {
  const [state, action, pending] = useActionState<ActionState, FormData>(createContentAction, null);
  const [type, setType] = useState<(typeof types)[number]["id"]>("material");
  const errors = state && !state.ok ? (state.fieldErrors ?? {}) : {};

  return (
    <FormDialog
      title="Novo conteúdo"
      subtitle={`${studentId ? "Exclusivo deste aluno" : "Vale para todos os alunos"} · começa como rascunho`}
      icon={<FilePlus2 strokeWidth={1.8} />}
      action={action}
      pending={pending}
      onClose={onClose}
      submitLabel="Criar e continuar"
      pendingLabel="Criando"
    >
      {studentId && <input type="hidden" name="studentId" value={studentId} />}
      <fieldset>
        <legend className="mb-1.5 text-[0.8rem] font-semibold text-[#241b3a]">Tipo</legend>
        <div className="grid gap-3 sm:grid-cols-2">
          {types.map((t) => {
            const active = type === t.id;
            return (
              <label
                key={t.id}
                className={cn(
                  "flex cursor-pointer items-start gap-3 rounded-[14px] border-[1.5px] bg-white p-4 transition-colors has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[#8b6be8]",
                  active ? "border-[#5b2bd0] bg-[#ede7ff]" : "border-[#cdbdf5] hover:bg-[#f6f4fa]",
                )}
              >
                <input type="radio" name="type" value={t.id} checked={active} onChange={() => setType(t.id)} className="mt-1 size-4 accent-[#5b2bd0]" />
                <span>
                  <span className="flex items-center gap-2 text-[0.92rem] font-bold text-[#241b3a]">
                    <t.icon aria-hidden className="size-4 text-[#5b2bd0]" />
                    {t.label}
                  </span>
                  <span className="mt-0.5 block text-[0.78rem] leading-snug text-[#5a5370]">{t.hint}</span>
                </span>
              </label>
            );
          })}
        </div>
      </fieldset>

      <div>
        <Label htmlFor="content-title">Título</Label>
        <input
          data-autofocus
          id="content-title"
          name="title"
          required
          autoComplete="off"
          maxLength={160}
          placeholder="Ex.: Phrasal verbs do dia a dia"
          className={cn(field, errors.title && "border-coral-deep")}
          aria-invalid={Boolean(errors.title) || undefined}
          aria-describedby={errors.title ? "content-title-erro" : undefined}
        />
        {errors.title && <p id="content-title-erro" role="alert" className="mt-1.5 text-[0.8rem] font-semibold text-[#9a3412]">{errors.title}</p>}
      </div>

      <ActionFeedback state={state} />
    </FormDialog>
  );
}
