"use client";

import { useState } from "react";
import { FileText, Paperclip, Trash2 } from "lucide-react";
import { Field } from "@/components/ui/form/text-field";
import type { Submission } from "@/domain/types";
import { SUBMISSION_BUCKET } from "@/server/repositories/courses.constants";
import { Btn } from "../components/ui";
import { ConfirmButton } from "../courses/confirm-button";
import { FileUpload } from "../courses/file-upload";
import { maxLabel } from "../courses/limits";
import { textareaClass } from "../courses/new-course-form";
import { Toast, useAction } from "../courses/use-action";
import { prepareSubmissionUploadAction, saveSubmissionAction } from "./actions";

/** Entrega do aluno: texto e/ou um arquivo. Dá para editar quantas vezes quiser. */
export function SubmissionForm({ assignmentId, submission }: { assignmentId: string; submission: Submission | null }) {
  const { run, pending, result, setResult } = useAction();
  const [body, setBody] = useState(submission?.body ?? "");
  const dirty = body !== (submission?.body ?? "");

  return (
    <div className="space-y-5">
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          run(() => saveSubmissionAction(assignmentId, { body, file: null }));
        }}
      >
        <Field label="Sua resposta" htmlFor="sub-body">
          <textarea id="sub-body" value={body} onChange={(e) => setBody(e.target.value)} rows={7} maxLength={10000} placeholder="Escreva aqui. Você também pode anexar um áudio ou arquivo abaixo." className={textareaClass} />
        </Field>
        <Btn type="submit" loading={pending} disabled={!dirty && Boolean(submission)}>
          {pending ? "Enviando" : submission ? "Atualizar entrega" : "Entregar"}
        </Btn>
      </form>

      <div className="border-t border-hairline pt-5">
        <p className="mb-2 flex items-center gap-2 text-[0.84rem] font-semibold text-midnight">
          <Paperclip aria-hidden className="size-4 text-purple" />
          Arquivo ou áudio (opcional)
        </p>
        {submission?.fileName && (
          <p className="mb-3 flex items-center gap-2 rounded-tile bg-canvas px-3 py-2.5 text-[0.84rem]">
            <FileText aria-hidden className="size-4 shrink-0 text-purple" />
            <span className="min-w-0 flex-1 truncate font-medium text-midnight">{submission.fileName}</span>
            <ConfirmButton confirmLabel="Sim, remover" pending={pending} onConfirm={() => run(() => saveSubmissionAction(assignmentId, { body, file: null, removeFile: true }))}>
              <Trash2 aria-hidden />
              <span className="sr-only">Remover arquivo</span>
            </ConfirmButton>
          </p>
        )}
        <FileUpload
          kind="submission"
          bucket={SUBMISSION_BUCKET}
          prepare={(f) => prepareSubmissionUploadAction({ assignmentId, fileName: f.name, size: f.size, mime: f.mime })}
          label={submission?.fileName ? "Trocar arquivo" : "Anexar arquivo"}
          icon={<Paperclip aria-hidden />}
          onUploaded={(f) => saveSubmissionAction(assignmentId, { body, file: { path: f.path, name: f.name } })}
        />
        <p className="mt-2 text-[0.74rem] text-muted">Áudio (MP3, M4A, WAV), PDF, Word, texto ou imagem, até {maxLabel}.</p>
      </div>
      <Toast result={result} onClose={() => setResult(null)} />
    </div>
  );
}
