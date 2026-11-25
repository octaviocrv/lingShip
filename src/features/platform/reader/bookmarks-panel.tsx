"use client";

import { Bookmark, X } from "lucide-react";

/** Lista de marcadores: lateral no computador, folha na parte de baixo no celular. */
export function BookmarksPanel({
  bookmarks,
  current,
  total,
  onGo,
  onRemove,
  onClose,
}: {
  bookmarks: number[];
  current: number;
  total: number;
  onGo: (page: number) => void;
  onRemove: (page: number) => void;
  onClose: () => void;
}) {
  return (
    <aside
      aria-label="Marcadores"
      className="absolute inset-x-3 bottom-20 z-30 max-h-[55svh] overflow-y-auto rounded-box bg-card p-4 shadow-soft ring-1 ring-hairline sm:inset-x-auto sm:right-4 sm:top-16 sm:bottom-24 sm:w-72 sm:max-h-none"
    >
      <div className="mb-3 flex items-center justify-between">
        <h2 className="font-sans text-[0.95rem] font-semibold text-midnight">Marcadores</h2>
        <button type="button" onClick={onClose} aria-label="Fechar marcadores" className="grid size-8 cursor-pointer place-items-center rounded-full text-muted transition-colors hover:bg-surface">
          <X aria-hidden className="size-4" />
        </button>
      </div>
      {bookmarks.length === 0 ? (
        <p className="py-4 text-[0.84rem] leading-relaxed text-muted">Nenhum marcador ainda. Use o ícone de marcador para guardar a página que você está lendo.</p>
      ) : (
        <ul className="space-y-1.5">
          {bookmarks.map((n) => (
            <li key={n} className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => onGo(n)}
                aria-current={n === current ? "page" : undefined}
                className="flex min-w-0 flex-1 cursor-pointer items-center gap-2.5 rounded-tile px-3 py-2.5 text-left text-[0.86rem] font-semibold text-midnight transition-colors hover:bg-surface aria-[current=page]:bg-surface"
              >
                <Bookmark aria-hidden className="size-4 shrink-0 fill-orange text-orange" />
                Página {n}
                <span className="ml-auto text-[0.72rem] font-normal text-muted">{Math.round((n / total) * 100)}%</span>
              </button>
              <button type="button" onClick={() => onRemove(n)} aria-label={`Remover marcador da página ${n}`} className="grid size-8 shrink-0 cursor-pointer place-items-center rounded-full text-muted transition-colors hover:bg-surface hover:text-coral-deep">
                <X aria-hidden className="size-3.5" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </aside>
  );
}
