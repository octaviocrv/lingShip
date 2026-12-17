"use client";

import { useContext, useState } from "react";
import { FileText, Paperclip, Trash2 } from "lucide-react";
import type { ContentItem } from "@/domain/types";
import { Field } from "@/components/ui/form/text-field";
import { CONTENT_BUCKET } from "@/server/repositories/courses.constants";
import { Btn, Card, CardHeader } from "../components/ui";
import { ConfirmButton } from "../courses/confirm-button";
import { FileUpload } from "../courses/file-upload";
import { fileSize, maxLabel } from "../courses/limits";
import { inputClass, textareaClass } from "../components/form-styles";
import { Toast, useAction } from "../courses/use-action";
import {
  deleteContentAction,
  prepareContentUploadAction,
  registerContentAttachmentAction,
  removeContentAttachmentAction,
  setContentStatusAction,
  updateContentAction,
  reviewSubmissionAction,
} from "./actions";
import { AudienceEditContext } from "./content-edit-dialog";

export function SubmissionReview({id,feedback}: {id:string;feedback?:string|null}) {
  const {run,pending,result,setResult} = useAction();
  return <form className="mt-4 space-y-2" onSubmit={e=>{e.preventDefault();const value=String(new FormData(e.currentTarget).get('feedback') ?? '');run(()=>reviewSubmissionAction(id,value));}}><label className="block text-sm">Devolutiva para o aluno<textarea name="feedback" defaultValue={feedback ?? ''} maxLength={10000} rows={3} className={textareaClass} /></label><Btn type="submit" size="sm" loading={pending}>Salvar devolutiva</Btn><Toast result={result} onClose={()=>setResult(null)} /></form>;
}

/** Título, descrição, link/prazo e publicação do material ou da atividade. */
export function ContentForm({ item, sessions=[] }: { item: ContentItem;sessions?:{id:string;label:string}[] }) {
  const { run, pending, result, setResult } = useAction();
  const { dirty: audienceDirty } = useContext(AudienceEditContext);
  const [title, setTitle] = useState(item.title);
  const [description, setDescription] = useState(item.description ?? "");
  const [url, setUrl] = useState(item.url ?? "");
  const [dueOn, setDueOn] = useState(item.dueOn ?? "");
  const [sessionId,setSessionId] = useState(item.sessionId ?? '');
  const published = item.status === "published";
  const isMaterial = item.type === "material";
  const dirty = sessionId !== (item.sessionId ?? '') || title !== item.title || description !== (item.description ?? "") || (isMaterial ? url !== (item.url ?? "") : dueOn !== (item.dueOn ?? ""));

  return (
    <Card>
      <CardHeader title={isMaterial ? "Dados do material" : "Dados da atividade"} />
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          run(() => updateContentAction(item.type, item.id, isMaterial ? { title, description, url,sessionId } : { title, description, dueOn,sessionId }));
        }}
      >
        <Field label="Título" htmlFor="c-title">
          <input id="c-title" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={160} required className={inputClass} />
        </Field>
        <Field label={isMaterial ? "Descrição (opcional)" : "Enunciado: o que o aluno deve fazer"} htmlFor="c-desc">
          <textarea id="c-desc" value={description} onChange={(e) => setDescription(e.target.value)} rows={isMaterial ? 4 : 7} maxLength={4000} className={textareaClass} />
        </Field>
        {isMaterial ? (
          <Field label="Link externo (opcional)" htmlFor="c-url">
            <input id="c-url" type="url" inputMode="url" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://" maxLength={500} className={inputClass} />
          </Field>
        ) : (
          <Field label="Prazo de entrega (opcional)" htmlFor="c-due">
            <input id="c-due" type="date" value={dueOn} onChange={(e) => setDueOn(e.target.value)} className={`${inputClass} max-w-xs`} />
          </Field>
        )}
        <Btn type="submit" loading={pending} disabled={!dirty}>
          {pending ? "Salvando" : "Salvar dados"}
        </Btn>
        {item.studentId && <label className="block text-sm">Encontro relacionado<select value={sessionId} onChange={e=>setSessionId(e.target.value)} className={inputClass}><option value="">Sem encontro</option>{sessions.map(s=><option key={s.id} value={s.id}>{s.label}</option>)}</select></label>}
      </form>

      <div className="mt-6 flex flex-wrap items-center gap-2.5 border-t border-hairline pt-5">
        <Btn
          variant={published ? "secondary" : "primary"}
          loading={pending}
          disabled={dirty || audienceDirty}
          onClick={() => run(() => setContentStatusAction(item.type, item.id, published ? "draft" : "published"))}
        >
          {published ? "Voltar para rascunho" : isMaterial ? "Publicar material" : "Publicar tarefa"}
        </Btn>
        <ConfirmButton size="md" variant="secondary" pending={pending} onConfirm={() => {
          if(item.deliveries && !window.confirm(`Excluir definitivamente esta atividade e suas ${item.deliveries} entregas, incluindo os arquivos? Esta ação não pode ser desfeita. Para preservá-las, cancele e despublique.`)) return;
          run(() => deleteContentAction(item.type, item.id,Boolean(item.deliveries)));
        }}>
          <Trash2 aria-hidden />
          Excluir
        </ConfirmButton>
        {(dirty || audienceDirty) && <span className="text-[0.78rem] text-muted">Salve {audienceDirty ? "os destinatários" : "os dados"} antes de publicar.</span>}
      </div>
      <Toast result={result} onClose={() => setResult(null)} />
    </Card>
  );
}

/** Arquivos anexados ao material ou à atividade (mesmo envio dos cursos). */
export function ContentAttachments({ item }: { item: ContentItem }) {
  const { run, pending, result, setResult } = useAction();
  return (
    <Card>
      <CardHeader title="Arquivos" icon={Paperclip} description={`PDF, Word, PowerPoint, Excel, imagem, áudio, vídeo ou ZIP, até ${maxLabel} cada.`} />
      {item.attachments.length > 0 && (
        <ul className="mb-4 space-y-2">
          {item.attachments.map((a) => (
            <li key={a.id} className="flex items-center gap-2 rounded-tile bg-canvas px-3 py-2.5 text-[0.84rem]">
              <FileText aria-hidden className="size-4 shrink-0 text-purple" />
              <span className="min-w-0 flex-1">
                {a.url ? (
                  <a href={a.url} className="block truncate font-medium text-midnight hover:text-purple">
                    {a.name}
                  </a>
                ) : (
                  <span className="block truncate font-medium text-midnight">{a.name}</span>
                )}
                <span className="text-[0.72rem] text-muted">{fileSize(a.sizeBytes)}</span>
              </span>
              <ConfirmButton confirmLabel="Remover" pending={pending} onConfirm={() => run(() => removeContentAttachmentAction(item.type, item.id, a.id))}>
                <Trash2 aria-hidden />
                <span className="sr-only">Remover {a.name}</span>
              </ConfirmButton>
            </li>
          ))}
        </ul>
      )}
      <FileUpload
        kind="content"
        bucket={CONTENT_BUCKET}
        prepare={(f) => prepareContentUploadAction({ type: item.type, contentId: item.id, fileName: f.name, size: f.size, mime: f.mime })}
        label="Anexar arquivo"
        icon={<Paperclip aria-hidden />}
        onUploaded={(f) => registerContentAttachmentAction(item.type, item.id, f)}
      />
      <Toast result={result} onClose={() => setResult(null)} />
    </Card>
  );
}
