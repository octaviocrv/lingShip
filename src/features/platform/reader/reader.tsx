"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import type { ReadableBook } from "@/server/repositories/reading";
import { cn } from "@/lib/cn";
import { BookmarksPanel } from "./bookmarks-panel";
import { openBook } from "./engines/pdf-engine";
import type { PageSize, ReaderEngine } from "./engines/types";
import { useElementSize, useFullscreen, useReadingState } from "./hooks";
import { PageView } from "./page-view";
import { BottomBar, TopBar } from "./reader-chrome";

/** Níveis de zoom em relação ao "ajustar à tela" (1 = a página inteira cabe, sem rolagem). */
const ZOOMS = [1, 1.25, 1.5, 2, 3];
/** Espaço reservado em volta da página para as barras não cobrirem o texto. */
const PAD_TOP = 68;
const PAD_BOTTOM = 76;
const PAD_SIDE = 12;
const CHROME_HIDE_MS = 3200;
const SWIPE_PX = 56;
const WHEEL_GAP_MS = 450;

/**
 * Leitor imersivo: a página se ajusta sozinha ao espaço, as barras somem quando a leitura
 * começa e voltam com um toque ou movimento do mouse. Não oferece baixar nem imprimir.
 */
export function Reader({ book }: { book: ReadableBook }) {
  const router = useRouter();
  const root = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const [engine, setEngine] = useState<ReaderEngine | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [pageSize, setPageSize] = useState<PageSize | null>(null);
  const [zoomIndex, setZoomIndex] = useState(0);
  const [chrome, setChrome] = useState(true);
  const [panel, setPanel] = useState(false);
  const total = engine?.pageCount ?? 0;

  const { page, setPage, bookmarks, bookmarked, toggleBookmark, removeBookmark } = useReadingState({
    attachmentId: book.id,
    initialPage: book.lastPage,
    initialBookmarks: book.bookmarks,
    total,
  });
  const fullscreen = useFullscreen(root);
  const stageSize = useElementSize(stage);

  // abre o livro (e fecha ao sair)
  useEffect(() => {
    let cancelled = false;
    let opened: ReaderEngine | null = null;
    openBook(book.url)
      .then((e) => {
        if (cancelled) return e.destroy();
        opened = e;
        setEngine(e);
        setStatus("ready");
      })
      .catch(() => !cancelled && setStatus("error"));
    return () => {
      cancelled = true;
      opened?.destroy();
    };
  }, [book.url]);

  // a última página salva pode passar do total se o arquivo foi trocado
  useEffect(() => {
    if (total && page > total) setPage(total);
  }, [total, page, setPage]);

  useEffect(() => {
    if (!engine || !total) return;
    let live = true;
    void engine.pageSize(Math.min(page, total)).then((s) => live && setPageSize(s));
    return () => {
      live = false;
    };
  }, [engine, page, total]);

  // tamanho da página: cabe inteira no espaço livre e depois multiplica pelo zoom
  const layout = useMemo(() => {
    if (!pageSize || !stageSize.width) return null;
    const availW = Math.max(stageSize.width - PAD_SIDE * 2, 120);
    const availH = Math.max(stageSize.height - PAD_TOP - PAD_BOTTOM, 120);
    const fit = Math.min(availW / pageSize.width, availH / pageSize.height);
    const scale = fit * ZOOMS[zoomIndex];
    return { scale, width: Math.round(pageSize.width * scale), height: Math.round(pageSize.height * scale) };
  }, [pageSize, stageSize, zoomIndex]);

  const zoomed = zoomIndex > 0;
  const go = useCallback((n: number) => setPage(n), [setPage]);
  const zoom = useCallback((dir: -1 | 0 | 1) => setZoomIndex((i) => (dir === 0 ? 0 : Math.min(ZOOMS.length - 1, Math.max(0, i + dir)))), []);

  // barras: aparecem com movimento e somem sozinhas durante a leitura
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const scheduleHide = useCallback(() => {
    if (hideTimer.current) clearTimeout(hideTimer.current);
    hideTimer.current = setTimeout(() => setChrome(false), CHROME_HIDE_MS);
  }, []);
  const wake = useCallback(() => {
    setChrome(true);
    scheduleHide();
  }, [scheduleHide]);
  useEffect(() => {
    scheduleHide();
    return () => {
      if (hideTimer.current) clearTimeout(hideTimer.current);
    };
  }, [scheduleHide]);
  const keepChrome = panel;
  useEffect(() => {
    if (keepChrome && hideTimer.current) clearTimeout(hideTimer.current);
    else if (!keepChrome) scheduleHide();
  }, [keepChrome, scheduleHide]);

  // teclado
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) {
        if ((e.key === "p" || e.key === "s") && (e.ctrlKey || e.metaKey)) e.preventDefault(); // sem imprimir nem salvar
        return;
      }
      const target = e.target as HTMLElement;
      const typing = target.tagName === "INPUT" && (target as HTMLInputElement).type !== "range";
      const onControl = target.tagName === "BUTTON" || target.tagName === "A";
      if (typing) return;
      const key = e.key;
      if (target.tagName === "INPUT" && (key === "ArrowLeft" || key === "ArrowRight")) return; // o controle de página usa as setas
      let handled = true;
      if (key === "ArrowRight" || key === "PageDown" || (key === " " && !onControl && !e.shiftKey)) go(page + 1);
      else if (key === "ArrowLeft" || key === "PageUp" || (key === " " && !onControl && e.shiftKey)) go(page - 1);
      else if (key === "Home") go(1);
      else if (key === "End") go(total);
      else if (key === "+" || key === "=") zoom(1);
      else if (key === "-" || key === "_") zoom(-1);
      else if (key === "0") zoom(0);
      else if (key === "f" || key === "F") fullscreen.toggle();
      else if (key === "b" || key === "B") toggleBookmark();
      else if (key === "m" || key === "M") setPanel((p) => !p);
      else if (key === "Escape") {
        if (panel) setPanel(false);
        else if (!document.fullscreenElement) router.push(book.backHref);
      } else handled = false;
      if (handled) {
        e.preventDefault();
        wake();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go, page, total, zoom, fullscreen, toggleBookmark, panel, router, book.backHref, wake]);

  // toque: deslizar vira a página; toque no meio mostra ou esconde as barras
  const touch = useRef<{ x: number; y: number } | null>(null);
  const onTouchStart = (e: React.TouchEvent) => {
    const t = e.touches[0];
    touch.current = e.touches.length === 1 ? { x: t.clientX, y: t.clientY } : null;
  };
  const onTouchEnd = (e: React.TouchEvent) => {
    const start = touch.current;
    touch.current = null;
    if (!start || zoomed) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - start.x;
    if (Math.abs(dx) > SWIPE_PX && Math.abs(t.clientY - start.y) < SWIPE_PX) go(page + (dx < 0 ? 1 : -1));
  };
  // roda do mouse (e trackpad): vira a página; com zoom, rola a página ampliada normalmente
  const lastWheel = useRef(0);
  const onWheel = (e: React.WheelEvent) => {
    if (zoomed || Math.abs(e.deltaY) < 4) return;
    const now = performance.now();
    if (now - lastWheel.current < WHEEL_GAP_MS) return; // a inércia do trackpad não pula várias páginas
    lastWheel.current = now;
    go(page + (e.deltaY > 0 ? 1 : -1));
    wake();
  };
  const onStageClick = (e: React.MouseEvent) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width;
    if (!zoomed && x < 0.2) go(page - 1);
    else if (!zoomed && x > 0.8) go(page + 1);
    else {
      setPanel(false);
      setChrome((v) => !v);
    }
  };

  if (status === "error") {
    return (
      <div className="fixed inset-0 grid place-items-center bg-canvas px-6 text-center">
        <div className="max-w-sm">
          <h1 className="font-serif text-[1.3rem] font-semibold text-midnight">Não foi possível abrir o livro agora</h1>
          <p className="mt-2 text-[0.9rem] text-muted">Volte e tente de novo em instantes. Se continuar, avise a Vanessa.</p>
          <Link href={book.backHref} className="mt-5 inline-flex h-11 items-center rounded-full bg-midnight px-6 text-[0.86rem] font-semibold text-snow">
            Voltar para {book.backLabel.toLowerCase()}
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div
      ref={root}
      onMouseMove={wake}
      className="fixed inset-0 overflow-hidden bg-canvas text-ink print:hidden"
      // sem barra de rolagem da página: toda a rolagem acontece (só com zoom) dentro do palco
      style={{ height: "100dvh" }}
    >
      <div className="absolute inset-x-0 top-0 z-30 h-[3px] bg-midnight/10" role="progressbar" aria-label="Progresso da leitura" aria-valuemin={0} aria-valuemax={100} aria-valuenow={total ? Math.round((page / total) * 100) : 0}>
        <div className="h-full bg-orange transition-[width] duration-300" style={{ width: `${total ? (page / total) * 100 : 0}%` }} />
      </div>

      <div
        ref={stage}
        onClick={onStageClick}
        onWheel={onWheel}
        onTouchStart={onTouchStart}
        onTouchEnd={onTouchEnd}
        className={cn("no-scrollbar absolute inset-0 overscroll-contain", zoomed ? "overflow-auto" : "overflow-hidden", !zoomed && "cursor-default")}
      >
        <div
          className="flex min-h-full min-w-full"
          style={{ paddingTop: PAD_TOP, paddingBottom: PAD_BOTTOM, paddingInline: PAD_SIDE, width: layout ? Math.max(layout.width + PAD_SIDE * 2, stageSize.width) : "100%", boxSizing: "border-box" }}
        >
          <div className="m-auto">
            {engine && layout ? (
              <PageView engine={engine} page={Math.min(page, total)} scale={layout.scale} width={layout.width} height={layout.height} />
            ) : (
              <p className="text-[0.9rem] text-muted" role="status">
                Abrindo o livro…
              </p>
            )}
          </div>
        </div>
      </div>

      <TopBar
        visible={chrome || panel}
        title={book.title}
        backHref={book.backHref}
        backLabel={book.backLabel}
        bookmarked={bookmarked}
        bookmarksOpen={panel}
        fullscreen={fullscreen.active}
        fullscreenSupported={fullscreen.supported}
        onToggleBookmark={toggleBookmark}
        onToggleBookmarks={() => setPanel((p) => !p)}
        onToggleFullscreen={fullscreen.toggle}
      />
      <BottomBar
        visible={chrome || panel}
        page={Math.min(page, Math.max(total, 1))}
        total={total}
        zoomPercent={Math.round(ZOOMS[zoomIndex] * 100)}
        canZoomOut={zoomIndex > 0}
        canZoomIn={zoomIndex < ZOOMS.length - 1}
        onPage={go}
        onZoom={zoom}
      />
      {panel && (
        <BookmarksPanel
          bookmarks={bookmarks}
          current={page}
          total={Math.max(total, 1)}
          onGo={(n) => {
            go(n);
            setPanel(false);
          }}
          onRemove={removeBookmark}
          onClose={() => setPanel(false)}
        />
      )}
    </div>
  );
}
