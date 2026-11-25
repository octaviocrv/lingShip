"use client";

import { useEffect, useState, useTransition } from "react";
import type { ActionState } from "@/domain/types";
import { Notice } from "@/components/feedback";

type Result = NonNullable<ActionState>;

/**
 * Roda uma Server Action a partir de um botão, guarda o resultado e mostra o carregando.
 * A própria ação já revalida a tela (revalidatePath), então a lista se atualiza sozinha.
 */
export function useAction() {
  const [pending, start] = useTransition();
  const [result, setResult] = useState<ActionState>(null);

  const run = (fn: () => Promise<Result>, onOk?: () => void) =>
    start(async () => {
      try {
        const r = await fn();
        setResult(r);
        if (r.ok) onOk?.();
      } catch {
        setResult({ ok: false, message: "Não foi possível concluir agora. Tente novamente em instantes." });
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
