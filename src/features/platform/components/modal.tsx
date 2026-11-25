"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import { X } from "lucide-react";
import { cn } from "@/lib/cn";
import { Btn } from "./ui";

const sizes = {
  sm: "max-w-md",
  md: "max-w-xl",
  lg: "max-w-4xl",
  xl: "max-w-5xl",
} as const;

export type ModalProps = {
  /** título do modal (vira o nome acessível do diálogo) */
  title: string;
  /** rótulo pequeno acima do título, ex.: "Ficha do aluno" */
  eyebrow?: string;
  /** linha de apoio abaixo do título, ex.: o e-mail */
  description?: ReactNode;
  /** à esquerda do título, ex.: avatar */
  leading?: ReactNode;
  /** à direita do título, antes do botão fechar, ex.: pílulas de status */
  aside?: ReactNode;
  /** rodapé fixo (ações do modal) */
  footer?: ReactNode;
  size?: keyof typeof sizes;
  /** chamado ao fechar: botão, tecla Esc ou clique fora. Quem usa decide o que fechar (estado ou rota). */
  onClose: () => void;
  /** id do elemento que recebe o foco ao fechar; sem ele, volta para quem estava com o foco ao abrir */
  returnFocusId?: string;
  children: ReactNode;
};

/**
 * Modal padrão da plataforma: abre no centro, sobre a tela atual, com fundo escurecido.
 * Usa o <dialog> nativo (prende o foco, fecha com Esc e deixa o resto da página inerte).
 * Tudo que abre numa "base flutuante" deve usar este componente, em vez de montar o próprio.
 *
 * Monte-o só enquanto estiver aberto: `{selected && <Modal ...>}`. Para trocar o conteúdo sem
 * fechar (ex.: outro aluno), passe `key`.
 */
export function Modal({ title, eyebrow, description, leading, aside, footer, size = "md", onClose, returnFocusId, children }: ModalProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  // sempre a versão mais recente, sem refazer o efeito (e reabrir o diálogo) a cada render
  const closeRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = onClose;
  });

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    const trigger = returnFocusId ? document.getElementById(returnFocusId) : (document.activeElement as HTMLElement | null);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    dialog.showModal();
    return () => {
      dialog.close();
      document.body.style.overflow = overflow;
      trigger?.focus?.({ preventScroll: true });
    };
  }, [returnFocusId]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      className={cn(
        "fixed inset-0 m-auto w-[calc(100%-1.5rem)] overflow-hidden rounded-2xl border border-hairline bg-canvas p-0 text-ink shadow-2xl backdrop:bg-midnight/45 backdrop:backdrop-blur-sm",
        sizes[size],
      )}
      onCancel={(event) => {
        event.preventDefault();
        closeRef.current();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) closeRef.current();
      }}
    >
      <div className="flex max-h-[90dvh] flex-col">
        <header className="flex shrink-0 items-center gap-3 border-b border-hairline bg-card px-4 py-4 sm:px-7">
          {leading}
          <div className="min-w-0 flex-1">
            {eyebrow && <p className="text-xs font-semibold text-purple">{eyebrow}</p>}
            <h2 id={titleId} className="break-words font-serif text-2xl font-semibold text-midnight">
              {title}
            </h2>
            {description && <p className="break-words text-xs text-muted">{description}</p>}
          </div>
          {aside}
          <Btn size="sm" variant="secondary" aria-label="Fechar" onClick={() => closeRef.current()}>
            <X aria-hidden />
          </Btn>
        </header>
        <div className="min-h-0 overflow-y-auto overscroll-contain p-4 sm:p-6">{children}</div>
        {footer && <footer className="flex shrink-0 flex-wrap items-center justify-end gap-2.5 border-t border-hairline bg-card px-4 py-3 sm:px-7">{footer}</footer>}
      </div>
    </dialog>
  );
}
