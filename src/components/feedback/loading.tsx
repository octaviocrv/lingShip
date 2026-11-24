import { cn } from "@/lib/cn";
import { messages } from "@/config/messages";

/**
 * Carregamento. `Spinner` para ações (botões, envio); `Skeleton`/`PageSkeleton` para telas, que
 * mostram a forma do que vai aparecer em vez de um vazio. A animação para com "reduzir movimento".
 */
export function Spinner({ className, label }: { className?: string; label?: string }) {
  return (
    <span role="status" className="inline-flex">
      <svg viewBox="0 0 24 24" fill="none" aria-hidden className={cn("size-4 animate-spin motion-reduce:animate-none", className)}>
        <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity="0.25" strokeWidth="3" />
        <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
      </svg>
      <span className="sr-only">{label ?? messages.loading.default}</span>
    </span>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden className={cn("animate-pulse rounded-tile bg-surface/80 motion-reduce:animate-none", className)} />;
}

/** Esqueleto de uma tela da plataforma: cabeçalho, cartões de resumo e um bloco grande. */
export function PageSkeleton({ cards = 4 }: { cards?: number }) {
  return (
    <div role="status" aria-busy="true" className="space-y-6">
      <span className="sr-only">{messages.loading.default}</span>
      <div className="space-y-3">
        <Skeleton className="h-9 w-64 max-w-full" />
        <Skeleton className="h-4 w-96 max-w-full" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: cards }, (_, i) => (
          <Skeleton key={i} className="h-28 rounded-box" />
        ))}
      </div>
      <Skeleton className="h-72 rounded-box" />
    </div>
  );
}
