"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowLeft, Bookmark, ChevronLeft, ChevronRight, Maximize2, Minimize2, Minus, Plus } from "lucide-react";
import { cn } from "@/lib/cn";

const iconButton =
  "grid size-10 shrink-0 cursor-pointer place-items-center rounded-full text-midnight transition-colors hover:bg-surface disabled:pointer-events-none disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-purple [&_svg]:size-[1.15rem]";

function Bar({ visible, edge, children }: { visible: boolean; edge: "top" | "bottom"; children: ReactNode }) {
  return (
    <div
      className={cn(
        "absolute inset-x-0 z-20 px-3 transition-[opacity,translate] duration-300 sm:px-5",
        edge === "top" ? "top-0 pt-3" : "bottom-0 pb-3",
        visible ? "opacity-100" : "pointer-events-none opacity-0",
        !visible && (edge === "top" ? "-translate-y-2" : "translate-y-2"),
      )}
    >
      <div className="mx-auto flex max-w-4xl items-center gap-1 rounded-full bg-card/90 px-2 py-1.5 shadow-soft ring-1 ring-hairline backdrop-blur-md">{children}</div>
    </div>
  );
}

export function TopBar({
  visible,
  title,
  backHref,
  backLabel,
  bookmarked,
  bookmarksOpen,
  fullscreen,
  fullscreenSupported,
  onToggleBookmark,
  onToggleBookmarks,
  onToggleFullscreen,
}: {
  visible: boolean;
  title: string;
  backHref: string;
  backLabel: string;
  bookmarked: boolean;
  bookmarksOpen: boolean;
  fullscreen: boolean;
  fullscreenSupported: boolean;
  onToggleBookmark: () => void;
  onToggleBookmarks: () => void;
  onToggleFullscreen: () => void;
}) {
  return (
    <Bar visible={visible} edge="top">
      <Link href={backHref} className="flex h-10 shrink-0 items-center gap-2 rounded-full pr-3 pl-2.5 text-[0.84rem] font-semibold text-purple transition-colors hover:bg-surface focus-visible:outline-2 focus-visible:outline-purple">
        <ArrowLeft aria-hidden className="size-4" />
        <span className="max-sm:sr-only">{backLabel}</span>
      </Link>
      <h1 className="min-w-0 flex-1 truncate px-1 text-center font-serif text-[0.98rem] font-semibold text-midnight">{title}</h1>
      <button type="button" onClick={onToggleBookmark} aria-pressed={bookmarked} aria-label={bookmarked ? "Remover marcador desta página" : "Marcar esta página"} title="Marcar página (B)" className={iconButton}>
        <Bookmark aria-hidden className={cn(bookmarked && "fill-orange text-orange")} />
      </button>
      <button type="button" onClick={onToggleBookmarks} aria-expanded={bookmarksOpen} className={cn(iconButton, "w-auto px-3 text-[0.8rem] font-semibold")} title="Ver marcadores (M)">
        Marcadores
      </button>
      {fullscreenSupported && (
        <button type="button" onClick={onToggleFullscreen} aria-label={fullscreen ? "Sair da tela cheia" : "Tela cheia"} title="Tela cheia (F)" className={iconButton}>
          {fullscreen ? <Minimize2 aria-hidden /> : <Maximize2 aria-hidden />}
        </button>
      )}
    </Bar>
  );
}

export function BottomBar({
  visible,
  page,
  total,
  zoomPercent,
  canZoomOut,
  canZoomIn,
  onPage,
  onZoom,
}: {
  visible: boolean;
  page: number;
  total: number;
  zoomPercent: number;
  canZoomOut: boolean;
  canZoomIn: boolean;
  onPage: (page: number) => void;
  onZoom: (direction: -1 | 0 | 1) => void;
}) {
  const percent = total ? Math.round((page / total) * 100) : 0;
  return (
    <Bar visible={visible} edge="bottom">
      <button type="button" onClick={() => onPage(page - 1)} disabled={page <= 1} aria-label="Página anterior" className={iconButton}>
        <ChevronLeft aria-hidden />
      </button>
      <div className="flex min-w-0 flex-1 flex-col items-stretch gap-0.5 px-2">
        <input
          type="range"
          min={1}
          max={Math.max(total, 1)}
          value={page}
          onChange={(e) => onPage(Number(e.target.value))}
          aria-label="Ir para a página"
          aria-valuetext={`Página ${page} de ${total}`}
          className="h-4 w-full cursor-pointer accent-purple"
        />
        <p className="text-center text-[0.72rem] font-medium text-muted" aria-live="off">
          Página {page} de {total || "…"} · {percent}%
        </p>
      </div>
      <button type="button" onClick={() => onPage(page + 1)} disabled={page >= total} aria-label="Próxima página" className={iconButton}>
        <ChevronRight aria-hidden />
      </button>
      <span aria-hidden className="mx-0.5 h-5 w-px bg-hairline" />
      <div className="flex items-center">
        <button type="button" onClick={() => onZoom(-1)} disabled={!canZoomOut} aria-label="Diminuir zoom" title="Diminuir (−)" className={iconButton}>
          <Minus aria-hidden />
        </button>
        <button type="button" onClick={() => onZoom(0)} aria-label="Ajustar à tela" title="Ajustar à tela (0)" className="h-10 w-14 cursor-pointer rounded-full text-[0.78rem] font-semibold text-midnight transition-colors hover:bg-surface">
          {zoomPercent}%
        </button>
        <button type="button" onClick={() => onZoom(1)} disabled={!canZoomIn} aria-label="Aumentar zoom" title="Aumentar (+)" className={iconButton}>
          <Plus aria-hidden />
        </button>
      </div>
    </Bar>
  );
}
