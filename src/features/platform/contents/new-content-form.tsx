"use client";

import { useActionState, useState } from "react";
import { ClipboardList, FolderOpen, Plus } from "lucide-react";
import type { ActionState } from "@/domain/types";
import { ActionFeedback } from "@/components/feedback";
import { Field } from "@/components/ui/form/text-field";
import { cn } from "@/lib/cn";
import { Btn, Card, CardHeader } from "../components/ui";
import { inputClass } from "../courses/new-course-form";
import { createContentAction } from "./actions";

const types = [
  { id: "material", label: "Material", hint: "Arquivo ou link para consulta (PDF, áudio, leitura)", icon: FolderOpen },
  { id: "activity", label: "Atividade", hint: "Tarefa para o aluno fazer e entregar", icon: ClipboardList },
] as const;

/** "Novo conteúdo": escolhe o tipo, dá o título e abre a tela de edição (nasce como rascunho). */
export function NewContent({studentId}: {studentId?:string} = {}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Btn onClick={() => setOpen((v) => !v)} aria-expanded={open}>
        <Plus aria-hidden />
        Novo conteúdo
      </Btn>
      {open && (
        <div className="basis-full">
          <NewContentForm studentId={studentId} onCancel={() => setOpen(false)} />
        </div>
      )}
    </>
  );
}

function NewContentForm({ onCancel, studentId }: { onCancel: () => void; studentId?:string }) {
  const [state, action, pending] = useActionState<ActionState, FormData>(createContentAction, null);
  const [type, setType] = useState<(typeof types)[number]["id"]>("material");
  const errors = state && !state.ok ? (state.fieldErrors ?? {}) : {};

  return (
    <Card className="mt-2 w-full max-w-2xl text-left">
      <CardHeader title="Novo conteúdo" description={studentId ? 'Exclusivo deste aluno. Começa como rascunho.' : 'Vale para todos os alunos. Começa como rascunho.'} />
      <form action={action} noValidate className="space-y-4">
        {studentId && <input type="hidden" name="studentId" value={studentId} />}
        <fieldset>
          <legend className="mb-2 text-[0.8rem] font-semibold text-midnight">Tipo</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            {types.map((t) => (
              <label
                key={t.id}
                className={cn(
                  "flex cursor-pointer items-start gap-3 rounded-tile border p-4 transition-colors",
                  type === t.id ? "border-purple/40 bg-surface" : "border-hairline hover:border-purple/25",
                )}
              >
                <input type="radio" name="type" value={t.id} checked={type === t.id} onChange={() => setType(t.id)} className="mt-1 accent-purple" />
                <span>
                  <span className="flex items-center gap-2 text-[0.92rem] font-semibold text-midnight">
                    <t.icon aria-hidden className="size-4 text-purple" />
                    {t.label}
                  </span>
                  <span className="mt-0.5 block text-[0.78rem] leading-snug text-muted">{t.hint}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>
        <Field label="Título" htmlFor="content-title" error={errors.title}>
          <input id="content-title" name="title" required autoFocus autoComplete="off" maxLength={160} className={inputClass} aria-invalid={Boolean(errors.title)} aria-describedby={errors.title ? "content-title-erro" : undefined} />
        </Field>
        <div className="flex flex-wrap items-center gap-3">
          <Btn type="submit" loading={pending}>
            {pending ? "Criando" : "Criar e continuar"}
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
