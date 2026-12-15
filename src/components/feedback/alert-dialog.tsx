"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import { CircleAlert, TriangleAlert } from "lucide-react";
import { cn } from "@/lib/cn";

/**
 * Diálogo de alerta: o nível mais forte das mensagens de erro. Só para o que exige decisão ou
 * impede de continuar (ex.: conflito de horário). Texto diz o que houve e o que fazer; dois
 * botões: Fechar e a ação principal.
 *  - role="alertdialog", foco preso (é um <dialog> modal), ESC fecha e o foco volta a quem abriu;
 *  - não fecha ao clicar no fundo: a pessoa precisa escolher;
 *  - âmbar (`warning`) para conflito/atenção; vermelho (`error`) só para falha de sistema.
 * Monte-o só enquanto estiver aberto: `{aberto && <AlertDialog ... />}`.
 */
export function AlertDialog({
  title,
  description,
  tone = "warning",
  closeLabel = "Fechar",
  primary,
  onClose,
}: {
  title: string;
  description: ReactNode;
  tone?: "warning" | "error";
  closeLabel?: string;
  /** ação principal; sem `onClick`, só fecha o diálogo */
  primary?: { label: string; onClick?: () => void };
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const descriptionId = useId();
  const closeRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = onClose;
  });

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    const opener = document.activeElement as HTMLElement | null;
    dialog.showModal();
    return () => {
      dialog.close();
      opener?.focus?.({ preventScroll: true });
    };
  }, []);

  const Icon = tone === "error" ? CircleAlert : TriangleAlert;
  const focusRing = "outline-none focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#8b6be8]";

  return (
    <dialog
      ref={ref}
      role="alertdialog"
      aria-modal="true"
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      onCancel={(event) => {
        event.preventDefault();
        closeRef.current();
      }}
      className="fixed inset-0 m-auto w-[min(440px,calc(100vw-2rem))] overflow-hidden rounded-[20px] border-0 bg-card p-0 text-ink shadow-[0_24px_60px_rgb(20_12_40/0.45)] backdrop:bg-[#140c28]/60 backdrop:backdrop-blur-[2px]"
    >
      <div className="p-6">
        <span aria-hidden className={cn("grid size-11 place-items-center rounded-[12px]", tone === "error" ? "bg-coral/10 text-coral-deep" : "bg-[#fff6ef] text-[#9a3412]")}>
          <Icon className="size-6" strokeWidth={2} />
        </span>
        <h2 id={titleId} className="mt-4 text-[1.2rem] font-bold leading-snug text-midnight">{title}</h2>
        <p id={descriptionId} className="mt-1.5 text-[0.9rem] leading-relaxed text-ink">{description}</p>
        <div className="mt-6 flex flex-wrap justify-end gap-3">
          <button
            type="button"
            onClick={() => closeRef.current()}
            className={cn("inline-flex h-11 cursor-pointer items-center rounded-full border-[1.5px] border-[#8f84ab] bg-white px-6 text-[0.86rem] font-semibold text-midnight transition-colors hover:bg-canvas", focusRing)}
          >
            {closeLabel}
          </button>
          {primary && (
            <button
              type="button"
              autoFocus
              onClick={() => {
                closeRef.current();
                primary.onClick?.();
              }}
              className={cn("inline-flex h-11 cursor-pointer items-center rounded-full bg-[#5b2bd0] px-6 text-[0.86rem] font-semibold text-white shadow-[0_6px_16px_rgb(91_43_208/0.3)] transition-colors hover:bg-[#4c1fb0]", focusRing)}
            >
              {primary.label}
            </button>
          )}
        </div>
      </div>
    </dialog>
  );
}
