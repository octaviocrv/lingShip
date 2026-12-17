"use client";

import { useActionState, useEffect, useState, type ReactNode } from "react";
import { ClipboardList, FilePlus2, FolderOpen, Plus } from "lucide-react";
import type { ActionState } from "@/domain/types";
import { ActionFeedback } from "@/components/feedback";
import { cn } from "@/lib/cn";
import { Btn } from "../components/ui";
import { FormDialog } from "../components/form-dialog";
import { field, Label } from "../lessons/modal-ui";
import { createContentAction, listAudienceStudentsAction } from "./actions";
import { AudiencePicker, type AudienceValue, type PickableStudent } from "./audience-picker";

// Na ficha de um aluno, a lista é buscada ao abrir o seletor e reaproveitada nos próximos modais.
let studentsCache: PickableStudent[] | null = null;

const types = [
  { id: "material", label: "Material", hint: "Arquivo ou link para consulta (PDF, áudio, leitura)", icon: FolderOpen },
  { id: "activity", label: "Tarefa", hint: "Para o aluno fazer e entregar", icon: ClipboardList },
] as const;
type ContentTypeId = (typeof types)[number]["id"];

/** "Novo conteúdo": botão que abre o modal para escolher o tipo e dar o título (nasce como rascunho). */
export function NewContent({ studentId, initialStudents, initialType }: { studentId?: string; initialStudents?: PickableStudent[]; initialType?: ContentTypeId } = {}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Btn onClick={() => setOpen(true)} aria-haspopup="dialog">
        <Plus aria-hidden />
        Novo conteúdo
      </Btn>
      {open && <NewContentDialog studentId={studentId} initialStudents={initialStudents} initialType={initialType} onClose={() => setOpen(false)} />}
    </>
  );
}

/** Botão dos cartões do estado vazio: abre o mesmo modal, já com o tipo escolhido (sem a escolha de tipo). */
export function StartContent({ type, children, initialStudents }: { type: ContentTypeId; children: ReactNode; initialStudents?: PickableStudent[] }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} aria-haspopup="dialog" className="inline-flex h-11 cursor-pointer items-center rounded-full border-2 border-[#5b2bd0] bg-white px-5 text-[0.86rem] font-bold text-[#4c1fb0] transition-colors outline-none hover:bg-[#ede7ff] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#8b6be8]">
        {children}
      </button>
      {open && <NewContentDialog fixedType={type} initialStudents={initialStudents} onClose={() => setOpen(false)} />}
    </>
  );
}

/** Modal do "Novo conteúdo". Ao criar, a ação leva direto para a tela de edição do conteúdo. */
function NewContentDialog({ onClose, studentId, fixedType, initialStudents, initialType }: { onClose: () => void; studentId?: string; /** tipo já escolhido (vindo dos cartões do estado vazio): some a escolha de tipo */ fixedType?: ContentTypeId; initialStudents?: PickableStudent[]; initialType?: ContentTypeId }) {
  const [state, action, pending] = useActionState<ActionState, FormData>(createContentAction, null);
  const [type, setType] = useState<ContentTypeId | null>(fixedType ?? initialType ?? null);
  const errors = state && !state.ok ? (state.fieldErrors ?? {}) : {};
  // vindo da ficha de um aluno, já nasce marcado só para ele (dá para incluir mais gente)
  const [audience, setAudience] = useState<AudienceValue>(studentId ? { audience: "selected", ids: [studentId] } : { audience: "all", ids: [] });
  const [students, setStudents] = useState<PickableStudent[] | null>(initialStudents ?? studentsCache);
  const [loadError, setLoadError] = useState(false);
  const [retry, setRetry] = useState(0);
  const needStudents = audience.audience === "selected" && students === null && !loadError;
  useEffect(() => {
    if (!needStudents) return;
    let alive = true;
    listAudienceStudentsAction()
      .then((list) => {
        studentsCache = list;
        if (alive) setStudents(list);
      })
      .catch(() => {
        if (alive) setLoadError(true);
      });
    return () => {
      alive = false;
    };
  }, [needStudents, retry]);

  return (
    <FormDialog
      title={fixedType === "material" ? "Novo material" : fixedType === "activity" ? "Nova tarefa" : "Novo conteúdo"}
      subtitle="Escolha para quem vale e dê um título"
      icon={fixedType === "activity" ? <ClipboardList strokeWidth={1.8} /> : fixedType === "material" ? <FolderOpen strokeWidth={1.8} /> : <FilePlus2 strokeWidth={1.8} />}
      action={action}
      pending={pending}
      onClose={onClose}
      submitLabel={fixedType === "material" ? "Criar material" : fixedType === "activity" ? "Criar tarefa" : "Criar e continuar"}
      pendingLabel="Criando"
    >
      {/* vindo da ficha de um aluno, é para lá que a ação volta */}
      {studentId && <input type="hidden" name="studentId" value={studentId} />}
      {fixedType ? (
        <input type="hidden" name="type" value={fixedType} />
      ) : (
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
        {errors.type && <p role="alert" className="mt-1.5 text-[0.8rem] font-semibold text-[#9a3412]">Escolha Material ou Tarefa.</p>}
      </fieldset>
      )}

      <div>
        <Label htmlFor="content-title">Título</Label>
        <input
          data-autofocus
          id="content-title"
          name="title"
          required
          autoComplete="off"
          maxLength={160}
          placeholder={type === "activity" ? "Ex.: Escreva sobre o seu fim de semana" : "Ex.: Phrasal verbs do dia a dia"}
          className={cn(field, errors.title && "border-coral-deep")}
          aria-invalid={Boolean(errors.title) || undefined}
          aria-describedby={errors.title ? "content-title-erro" : undefined}
        />
        {errors.title && <p id="content-title-erro" role="alert" className="mt-1.5 text-[0.8rem] font-semibold text-[#9a3412]">{errors.title}</p>}
      </div>

      <AudiencePicker
        students={students ?? []}
        loading={students === null}
        loadError={loadError}
        onRetry={() => { setLoadError(false); setRetry((count) => count + 1); }}
        value={audience}
        onChange={setAudience}
        asFormFields
        error={errors.audience}
      />

      <ActionFeedback state={state} />
    </FormDialog>
  );
}
