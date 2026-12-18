"use client";

import type { ReactNode } from "react";
import { RotateCw, TriangleAlert } from "lucide-react";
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
  className,
}: {
  title?: ReactNode;
  description?: ReactNode;
  onRetry?: () => void;
  /** ações extras (ex.: link para o início) */
  actions?: ReactNode;
  reference?: string;
  framed?: boolean;
  className?: string;
}) {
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
            className="inline-flex h-11 cursor-pointer items-center justify-center gap-2 rounded-full bg-orange px-5 text-[0.86rem] font-semibold text-midnight shadow-[0_8px_20px_-8px_rgb(249_115_22/0.6)] transition hover:bg-orange-hover"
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
