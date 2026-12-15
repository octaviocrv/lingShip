"use client";

import type { ReactNode } from "react";
import { CircleAlert, RotateCw, TriangleAlert } from "lucide-react";
import { messages } from "@/config/messages";
import { cn } from "@/lib/cn";

/**
 * Tela de erro inesperado (usada pelos error.tsx). Nunca mostra a mensagem técnica: ela vai para
 * o registro do navegador/servidor. O `reference` é só um código curto para a equipe localizar o
 * problema se a pessoa avisar.
 */
export function ErrorState({
  title = messages.error.page.title,
  description = messages.error.page.description,
  onRetry,
  actions,
  reference,
  framed = true,
  size = "page",
  retrying = false,
  className,
}: {
  title?: ReactNode;
  description?: ReactNode;
  onRetry?: () => void;
  /** ações extras (ex.: link para o início) */
  actions?: ReactNode;
  reference?: string;
  framed?: boolean;
  /** `inline`: erro dentro de um bloco da tela (agenda, relatório, lista); só ele mostra o erro */
  size?: "page" | "inline";
  /** `inline`: refazendo a leitura (desabilita o botão e avisa) */
  retrying?: boolean;
  className?: string;
}) {
  if (size === "inline") {
    return (
      <div role="alert" className={cn("flex flex-col items-center rounded-[14px] border border-hairline bg-card px-6 py-8 text-center", className)}>
        <span aria-hidden className="grid size-9 place-items-center rounded-full bg-coral/10 text-coral-deep">
          <CircleAlert className="size-[18px]" strokeWidth={2.2} />
        </span>
        <h3 className="mt-3 text-[0.95rem] font-bold leading-snug text-midnight">{title}</h3>
        <p className="mt-1 max-w-sm text-[0.84rem] leading-relaxed text-ink">{description}</p>
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            disabled={retrying}
            aria-busy={retrying || undefined}
            className="mt-4 inline-flex h-11 cursor-pointer items-center justify-center gap-2 rounded-full border-2 border-[#5b2bd0] bg-white px-6 text-[0.86rem] font-bold text-[#4c1fb0] transition-colors outline-none hover:bg-[#ede7ff] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#8b6be8] disabled:cursor-wait disabled:opacity-70"
          >
            <RotateCw aria-hidden className={cn("size-4", retrying && "animate-spin")} />
            {retrying ? "Tentando…" : "Tentar novamente"}
          </button>
        )}
        {actions}
      </div>
    );
  }

  return (
    <div
      role="alert"
      className={cn("flex flex-col items-center px-6 py-12 text-center sm:py-16", framed && "rounded-box bg-card shadow-card", className)}
    >
      <span aria-hidden className="mb-5 grid size-16 place-items-center rounded-full bg-coral/10 text-coral-deep">
        <TriangleAlert className="size-7" strokeWidth={1.8} />
      </span>
      <h2 className="font-serif text-[1.4rem] font-semibold leading-snug text-midnight">{title}</h2>
      <p className="mt-2 max-w-md text-[0.92rem] leading-relaxed text-muted">{description}</p>
      <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex h-11 cursor-pointer items-center justify-center gap-2 rounded-full bg-orange-deep px-5 text-[0.86rem] font-semibold text-white shadow-[0_2px_6px_-2px_rgb(194_65_12/0.35)] transition hover:bg-[#9a3412]"
          >
            <RotateCw aria-hidden className="size-4" />
            Tentar de novo
          </button>
        )}
        {actions}
      </div>
      {reference && <p className="mt-6 text-[0.72rem] text-muted/80">Código para a equipe: {reference}</p>}
    </div>
  );
}
