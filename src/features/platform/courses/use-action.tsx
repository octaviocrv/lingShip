"use client";

import { useEffect, useState, useTransition } from "react";
import type { ActionState } from "@/domain/types";
import { isRedirectError } from "next/dist/client/components/redirect-error";
import { Notice } from "@/components/feedback";

type Result = NonNullable<ActionState>;

/**
 * Roda uma Server Action a partir de um botão, guarda o resultado e mostra o carregando.
 * A própria ação já revalida a tela (revalidatePath), então a lista se atualiza sozinha.
 */
export function useAction() {
  const [pending, start] = useTransition();
  const [result, setResult] = useState<ActionState>(null);

  /**
   * `onFail` recebe o resultado de erro; se devolver `true`, a tela já tratou (ex.: abriu um
   * diálogo) e o aviso padrão deste hook não é guardado.
   */
  const run = (fn: () => Promise<Result>, onOk?: () => void, onFail?: (result: Extract<Result, { ok: false }>) => boolean | void) =>
    start(async () => {
      let r: Result;
      try {
        r = await fn();
      } catch (error) {
        // Ações de excluir terminam com redirect(): o Next sinaliza isso como um "erro" especial.
        // Não é falha, a tela já está indo para outra página. Sem este desvio o aviso de erro
        // piscava um instante antes de a exclusão concluir.
        if (isRedirectError(error)) return;
        r = { ok: false, message: "Não foi possível concluir agora. Tente novamente em instantes." };
      }
      if (r.ok) {
        setResult(r);
        onOk?.();
      } else if (!onFail?.(r)) {
        setResult(r);
      }
    });

  return { run, pending, result, setResult };
}

/** Aviso flutuante no rodapé da tela: sucesso some sozinho; erro fica até o próximo clique. */
export function Toast({ result, onClose }: { result: ActionState; onClose: () => void }) {
  useEffect(() => {
    if (!result?.ok) return;
    const t = window.setTimeout(onClose, 3500);
    return () => window.clearTimeout(t);
  }, [result, onClose]);

  if (!result) return null;
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-20 z-50 flex justify-center px-4 lg:bottom-6">
      <div className="pointer-events-auto w-full max-w-md shadow-card-hover" onClick={result.ok ? undefined : onClose}>
        <Notice tone={result.ok ? "success" : "error"}>{result.message}</Notice>
      </div>
    </div>
  );
}
