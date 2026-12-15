"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import { X } from "lucide-react";
import { Spinner } from "@/components/feedback";
import { cn } from "@/lib/cn";
import { closeAction, focus, primaryAction } from "../lessons/modal-ui";

/*
 * Modais no visual do "Agendar aula": cabeçalho escuro com ícone, corpo claro e rodapé.
 * Abrem na hora (só estado da tela) ou por URL (quem os monta decide). Monte-os só enquanto
 * estiverem abertos: `{aberto && <FormDialog ... />}`.
 *  - foco preso (é um <dialog> modal), ESC e clique no fundo fecham, o foco volta a quem abriu;
 *  - enquanto `busy`, nada fecha (a ação costuma redirecionar sozinha ao terminar);
 *  - o campo com `data-autofocus` recebe o foco ao abrir.
 * `ModalDialog` é o casco (com `action` vira um <form>); `FormDialog` já traz Cancelar + ação principal.
 */
export function ModalDialog({
  title,
  subtitle,
  icon,
  onClose,
  busy = false,
  size = "md",
  action,
  footer,
  children,
}: {
  title: string;
  subtitle?: string;
  icon: ReactNode;
  onClose: () => void;
  busy?: boolean;
  size?: "md" | "lg";
  /** com `action`, o conteúdo todo vira um formulário (rodapé com botão de envio) */
  action?: (formData: FormData) => void;
  footer?: ReactNode;
  children: ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  const busyRef = useRef(busy);
  const closeRef = useRef(onClose);
  useEffect(() => {
    busyRef.current = busy;
    closeRef.current = onClose;
  });
  const requestClose = () => {
    if (!busyRef.current) closeRef.current();
  };

  // abre como diálogo modal (resto da página inerte); ao fechar devolve o foco a quem abriu
  useEffect(() => {
    const el = dialog.current;
    if (!el) return;
    const trigger = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    el.showModal();
    el.querySelector<HTMLElement>("[data-autofocus]")?.focus({ preventScroll: true });
    return () => {
      el.close();
      document.body.style.overflow = overflow;
      trigger?.focus?.({ preventScroll: true });
    };
  }, []);

  const frame = "flex max-h-[92dvh] flex-col";
  const content = (
    <>
      <header className="flex shrink-0 items-center gap-4 bg-[#241b3a] p-6">
        <span aria-hidden className="grid size-12 shrink-0 place-items-center rounded-[12px] bg-white/[0.14] text-white [&_svg]:size-6">
          {icon}
        </span>
        <div className="min-w-0 flex-1">
          <h2 id={titleId} className="text-[1.625rem] font-bold leading-tight text-white">{title}</h2>
          {subtitle && <p className="mt-0.5 truncate text-[0.86rem] text-[#d9d2ee]">{subtitle}</p>}
        </div>
        <button type="button" aria-label="Fechar" onClick={requestClose} disabled={busy} className={cn("grid size-11 shrink-0 cursor-pointer place-items-center rounded-full border-[1.5px] border-white/45 text-white transition-colors hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-50", focus)}>
          <X aria-hidden className="size-5" />
        </button>
      </header>

      <div className="flex min-h-0 flex-col gap-5 overflow-y-auto overscroll-contain p-6">{children}</div>

      {footer && <footer className="flex shrink-0 flex-wrap items-center justify-end gap-3 border-t border-[#e6e1f0] bg-white px-6 py-4">{footer}</footer>}
    </>
  );

  return (
    <dialog
      ref={dialog}
      aria-labelledby={titleId}
      aria-modal="true"
      onCancel={(event) => {
        event.preventDefault();
        requestClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) requestClose();
      }}
      className={cn(
        "fixed inset-0 m-auto max-w-[calc(100vw-2rem)] overflow-hidden rounded-[20px] border-0 bg-[#f6f4fa] p-0 text-left font-sans text-[#241b3a] shadow-[0_24px_60px_rgba(20,12,40,0.45)] backdrop:bg-[#140c28]/60 backdrop:backdrop-blur-sm",
        size === "lg" ? "w-[720px]" : "w-[560px]",
      )}
    >
      {action ? (
        <form action={action} noValidate className={frame}>
          {content}
        </form>
      ) : (
        <div className={frame}>{content}</div>
      )}
    </dialog>
  );
}

/** Modal de formulário: Cancelar + ação principal no rodapé. */
export function FormDialog({
  action,
  pending,
  onClose,
  submitLabel,
  pendingLabel,
  ...rest
}: {
  title: string;
  subtitle?: string;
  icon: ReactNode;
  action: (formData: FormData) => void;
  pending: boolean;
  onClose: () => void;
  submitLabel: string;
  pendingLabel: string;
  children: ReactNode;
}) {
  return (
    <ModalDialog
      {...rest}
      action={action}
      busy={pending}
      onClose={onClose}
      footer={
        <>
          <button type="button" onClick={onClose} disabled={pending} className={cn(closeAction, "disabled:cursor-not-allowed disabled:opacity-50")}>Cancelar</button>
          <button type="submit" disabled={pending} aria-busy={pending || undefined} className={primaryAction}>
            {pending && <Spinner />}
            {pending ? pendingLabel : submitLabel}
          </button>
        </>
      }
    />
  );
}
