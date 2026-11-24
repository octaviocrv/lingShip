"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, ImageOff, X } from "lucide-react";
import type { StudentMedia } from "@/domain/types";
import { dateBR } from "@/lib/format";
import { cn } from "@/lib/cn";

/**
 * Fotos dos registros (páginas do caderno, aula). As URLs são assinadas e temporárias, por isso
 * <img> simples: o otimizador do Next guardaria em cache um endereço que expira.
 */
export function PhotoGallery({
  photos,
  variant = "grid",
  showDate = true,
}: {
  photos: StudentMedia[];
  variant?: "grid" | "strip";
  showDate?: boolean;
}) {
  const [open, setOpen] = useState<number | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);

  const go = useCallback((delta: number) => setOpen((i) => (i === null ? i : (i + delta + photos.length) % photos.length)), [photos.length]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open !== null && !dialog.open) dialog.showModal();
    if (open === null && dialog.open) dialog.close();
  }, [open]);

  useEffect(() => {
    if (open === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") go(1);
      if (e.key === "ArrowLeft") go(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, go]);

  if (photos.length === 0) return null;
  const current = open === null ? null : photos[open];

  return (
    <>
      <ul className={cn(variant === "grid" ? "grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4" : "flex gap-2.5 overflow-x-auto pb-1")}>
        {photos.map((photo, index) => (
          <li key={photo.id} className={variant === "strip" ? "w-28 shrink-0" : undefined}>
            <button
              type="button"
              onClick={() => setOpen(index)}
              className="group block w-full cursor-zoom-in text-left focus-visible:outline-none"
              aria-label={`Ampliar: ${photo.caption ?? "foto do registro"}`}
            >
              <span className="relative block aspect-[3/4] overflow-hidden rounded-tile bg-canvas ring-1 ring-hairline transition group-hover:ring-purple/40 group-focus-visible:ring-2 group-focus-visible:ring-purple">
                {photo.url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={photo.url} alt="" loading="lazy" className="size-full object-cover transition duration-300 group-hover:scale-[1.03]" />
                ) : (
                  <span className="grid size-full place-items-center text-muted">
                    <ImageOff aria-hidden className="size-5" />
                  </span>
                )}
              </span>
              {variant === "grid" && (
                <span className="mt-2 block">
                  {showDate && photo.date && <span className="block text-[0.72rem] font-semibold text-purple">{dateBR(photo.date)}</span>}
                  {photo.caption && <span className="line-clamp-2 block text-[0.8rem] leading-snug text-ink">{photo.caption}</span>}
                </span>
              )}
            </button>
          </li>
        ))}
      </ul>

      <dialog
        ref={dialogRef}
        onClose={() => setOpen(null)}
        onClick={(e) => e.target === e.currentTarget && setOpen(null)}
        className="m-auto max-h-[94dvh] w-[min(94vw,880px)] overflow-visible bg-transparent p-0 backdrop:bg-midnight/80 backdrop:backdrop-blur-sm"
        aria-label={current?.caption ?? "Foto do registro"}
      >
        {current && (
          <figure className="relative flex max-h-[94dvh] flex-col overflow-hidden rounded-box bg-card shadow-card">
            <div className="relative min-h-0 flex-1 bg-midnight">
              {current.url && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={current.url} alt={current.caption ?? "Foto do registro"} className="mx-auto max-h-[78dvh] w-auto object-contain" />
              )}
              {photos.length > 1 && (
                <>
                  <NavButton side="left" onClick={() => go(-1)} />
                  <NavButton side="right" onClick={() => go(1)} />
                </>
              )}
            </div>
            <figcaption className="flex items-start justify-between gap-4 px-5 py-4">
              <span>
                {current.date && <span className="block text-[0.74rem] font-semibold text-purple">{dateBR(current.date)}</span>}
                <span className="block text-[0.9rem] text-ink">{current.caption ?? "Registro do encontro"}</span>
                <span className="mt-0.5 block text-[0.72rem] text-muted">
                  {open! + 1} de {photos.length}
                </span>
              </span>
              <button
                type="button"
                onClick={() => setOpen(null)}
                className="grid size-9 shrink-0 cursor-pointer place-items-center rounded-full bg-canvas text-midnight hover:bg-surface"
                aria-label="Fechar"
              >
                <X aria-hidden className="size-4" />
              </button>
            </figcaption>
          </figure>
        )}
      </dialog>
    </>
  );
}

function NavButton({ side, onClick }: { side: "left" | "right"; onClick: () => void }) {
  const Icon = side === "left" ? ChevronLeft : ChevronRight;
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={side === "left" ? "Foto anterior" : "Próxima foto"}
      className={cn(
        "absolute top-1/2 grid size-10 -translate-y-1/2 cursor-pointer place-items-center rounded-full bg-card/90 text-midnight shadow-card hover:bg-card",
        side === "left" ? "left-3" : "right-3",
      )}
    >
      <Icon aria-hidden className="size-5" />
    </button>
  );
}
