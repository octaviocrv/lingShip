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
  /** só na variante "lume": faixa de números dentro do cabeçalho escuro, abaixo de um divisor */
  stats?: ReactNode;
  /** só na variante "lume": barra fixa (ex.: abas) entre o cabeçalho e o corpo que rola */
  subheader?: ReactNode;
  /** rodapé fixo (ações do modal) */
  footer?: ReactNode;
  size?: keyof typeof sizes;
  /** "lume": cabeçalho escuro, corpo lavanda e rodapé branco, o mesmo visual do modal "Agendar aula". */
  variant?: "default" | "lume";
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
export function Modal({ title, eyebrow, description, leading, aside, stats, subheader, footer, size = "md", variant = "default", onClose, returnFocusId, children }: ModalProps) {
  const lume = variant === "lume";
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
        "fixed inset-0 m-auto w-[calc(100%-1.5rem)] overflow-hidden p-0 text-ink backdrop:backdrop-blur-sm",
        lume
          ? "rounded-[20px] border-0 bg-[#f6f4fa] font-sans text-[#241b3a] shadow-[0_24px_60px_rgba(20,12,40,0.45)] backdrop:bg-[#140c28]/60"
          : "rounded-2xl border border-hairline bg-canvas shadow-2xl backdrop:bg-midnight/45",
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
      <div className={cn("flex flex-col", lume ? "max-h-[92dvh]" : "max-h-[90dvh]")}>
        <header className={cn("relative shrink-0", lume ? cn("overflow-hidden bg-[#241b3a] px-7 pt-6", !stats && "pb-6") : "flex items-center gap-3 border-b border-hairline bg-card px-4 py-4 sm:px-7")}>
          {lume && <span aria-hidden className="pointer-events-none absolute -right-20 -top-28 size-80 rounded-full bg-[#5b2bd0]/25" />}
          <div className={cn("flex items-center gap-4", lume ? "relative" : "min-w-0 flex-1 gap-3")}>
            {leading}
            <div className="min-w-0 flex-1">
              {eyebrow && <p className={cn(lume ? "text-[0.7rem] font-bold uppercase tracking-[0.12em] text-[#d9d2ee]" : "text-xs font-semibold text-purple")}>{eyebrow}</p>}
              <h2 id={titleId} className={cn("break-words", lume ? "font-sans text-[2rem] font-bold leading-tight text-white" : "font-serif text-2xl font-semibold text-midnight")}>
                {title}
              </h2>
              {description && <p className={cn("break-words", lume ? "mt-0.5 truncate text-[0.86rem] text-[#d9d2ee]" : "text-xs text-muted")}>{description}</p>}
            </div>
            {aside}
            {lume ? (
              <button type="button" aria-label="Fechar" onClick={() => closeRef.current()} className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-full border-[1.5px] border-white/45 text-white outline-none transition-colors hover:bg-white/10 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#8b6be8]">
                <X aria-hidden className="size-5" />
              </button>
            ) : (
              <Btn size="sm" variant="secondary" aria-label="Fechar" onClick={() => closeRef.current()}>
                <X aria-hidden />
              </Btn>
            )}
          </div>
          {lume && stats && <div className="relative mt-5 border-t border-white/15">{stats}</div>}
        </header>
        {lume && subheader}
        <div className={cn("min-h-0 overflow-y-auto overscroll-contain", lume ? "p-6" : "p-4 sm:p-6")}>{children}</div>
        {footer && <footer className={cn("flex shrink-0 flex-wrap items-center justify-end gap-2.5 border-t bg-card", lume ? "border-[#e6e1f0] bg-white px-6 py-4" : "border-hairline px-4 py-3 sm:px-7")}>{footer}</footer>}
      </div>
    </dialog>
  );
}
