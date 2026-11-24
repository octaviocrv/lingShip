"use client";

import { useState, useTransition } from "react";
import { Eye, EyeOff, Send } from "lucide-react";
import type { ActionState } from "@/domain/types";
import { ActionFeedback } from "@/components/feedback";
import { messages } from "@/config/messages";
import { Btn } from "../components/ui";
import { inviteStudentAction, setProductionStatusAction, setStudentContentStatusAction } from "./actions";

/** Botão que roda uma Server Action e mostra o resultado em texto (acessível, sem sumir sozinho). */
function useRun() {
  const [pending, startTransition] = useTransition();
  const [result, setResult] = useState<ActionState>(null);
  const run = (action: () => Promise<ActionState>) => {
    setResult(null);
    startTransition(async () => {
      try {
        setResult(await action());
      } catch {
        setResult({ ok: false, message: messages.error.saveFailed });
      }
    });
  };
  return { pending, result, run };
}

const Result = ({ result }: { result: ActionState }) => (result ? <ActionFeedback state={result} className="max-w-md text-left" /> : null);

export function StudentActions({ studentId, hasAccount, hasEmail, drafts }: { studentId: string; hasAccount: boolean; hasEmail: boolean; drafts: number }) {
  const invite = useRun();
  const publish = useRun();

  return (
    <div className="flex flex-col items-start gap-2 sm:items-end">
      <div className="flex flex-wrap gap-2.5">
        {!hasAccount && (
          <Btn variant="secondary" loading={invite.pending} disabled={!hasEmail} onClick={() => invite.run(() => inviteStudentAction(studentId))}>
            {!invite.pending && <Send aria-hidden />}
            {invite.pending ? "Enviando" : "Convidar para a plataforma"}
          </Btn>
        )}
        <Btn
          loading={publish.pending}
          disabled={drafts === 0}
          onClick={() => publish.run(() => setStudentContentStatusAction(studentId, "published"))}
        >
          {!publish.pending && <Eye aria-hidden />}
          {publish.pending ? "Publicando" : drafts > 0 ? `Publicar ${drafts} ${drafts === 1 ? "item" : "itens"} para o aluno` : "Nada a publicar"}
        </Btn>
      </div>
      {!hasAccount && !hasEmail && <p className="text-[0.78rem] text-muted">Cadastre um e-mail para poder convidar.</p>}
      <Result result={invite.result} />
      <Result result={publish.result} />
    </div>
  );
}

/** Publica ou volta para rascunho uma produção específica. */
export function ProductionVisibility({ productionId, studentId, published }: { productionId: string; studentId: string; published: boolean }) {
  const { pending, result, run } = useRun();
  return (
    <span className="inline-flex items-center gap-2">
      <Btn
        size="sm"
        variant="ghost"
        disabled={pending}
        onClick={() => run(() => setProductionStatusAction(productionId, studentId, published ? "draft" : "published"))}
      >
        {published ? <EyeOff aria-hidden /> : <Eye aria-hidden />}
        {published ? "Voltar para rascunho" : "Publicar"}
      </Btn>
      {result && !result.ok && <span role="alert" className="text-[0.76rem] text-coral-deep">{result.message}</span>}
    </span>
  );
}
