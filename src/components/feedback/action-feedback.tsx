import { messages } from "@/config/messages";
import type { ActionState } from "@/domain/types";
import { Notice } from "./notice";

/**
 * Resultado de uma Server Action (formulários e botões da plataforma) no formato padrão:
 *  - sucesso  -> aviso verde;
 *  - campo com problema -> aviso âmbar "confira os campos" (cada campo mostra o seu motivo);
 *  - falha geral -> aviso coral com a mensagem humana vinda da ação.
 * É uma região `aria-live`: leitores de tela anunciam o resultado.
 */
export function ActionFeedback({ state, className }: { state: ActionState; className?: string }) {
  if (!state) return <div aria-live="polite" className="sr-only" />;

  if (state.ok) {
    return <Notice tone="success" className={className}>{state.message}</Notice>;
  }
  if (state.fieldErrors && Object.keys(state.fieldErrors).length > 0) {
    return <Notice tone="warning" className={className}>{state.message || messages.error.checkFields}</Notice>;
  }
  return <Notice tone="error" className={className}>{state.message || messages.error.generic}</Notice>;
}
