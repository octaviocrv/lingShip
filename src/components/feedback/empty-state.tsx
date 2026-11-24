import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/cn";

/**
 * Estado vazio: explica POR QUE não há nada e O QUE fazer. Nunca deixe uma lista ou tabela em branco.
 *  - page:   a tela (ou o cartão) inteira está vazia; ícone grande, título e ação.
 *  - inline: uma lista dentro de um cartão está vazia; discreto, em caixa tracejada.
 */
export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  size = "page",
  framed = true,
  className,
}: {
  icon?: LucideIcon;
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  size?: "page" | "inline";
  /** só no tamanho page: desenha o cartão branco em volta (desligue se já estiver dentro de um) */
  framed?: boolean;
  className?: string;
}) {
  if (size === "inline") {
    return (
      <div className={cn("flex flex-col items-center rounded-tile border border-dashed border-hairline bg-canvas/60 px-4 py-6 text-center", className)}>
        {Icon && (
          <span aria-hidden className="mb-2.5 grid size-9 place-items-center rounded-full bg-surface text-purple">
            <Icon className="size-[18px]" strokeWidth={2} />
          </span>
        )}
        <p className="text-[0.9rem] font-semibold text-midnight">{title}</p>
        {description && <p className="mt-1 max-w-sm text-[0.82rem] leading-relaxed text-muted">{description}</p>}
        {action && <div className="mt-3">{action}</div>}
      </div>
    );
  }

  return (
    <div
      className={cn(
        "flex flex-col items-center px-6 py-12 text-center sm:py-16",
        framed && "rounded-box bg-card shadow-card",
        className,
      )}
    >
      {Icon && (
        <span aria-hidden className="mb-5 grid size-16 place-items-center rounded-full bg-surface text-purple">
          <Icon className="size-7" strokeWidth={1.8} />
        </span>
      )}
      <h2 className="font-serif text-[1.4rem] font-semibold leading-snug text-midnight">{title}</h2>
      {description && <p className="mt-2 max-w-md text-[0.92rem] leading-relaxed text-muted">{description}</p>}
      {action && <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">{action}</div>}
    </div>
  );
}
