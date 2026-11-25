"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type RefObject } from "react";
import { saveReadingStateAction } from "./actions";

/** Tamanho útil de um elemento, atualizado quando a janela muda (girar o celular, redimensionar, tela cheia). */
export function useElementSize(ref: RefObject<HTMLElement | null>) {
  const [size, setSize] = useState({ width: 0, height: 0 });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const read = () => setSize({ width: el.clientWidth, height: el.clientHeight });
    read();
    const observer = new ResizeObserver(read);
    observer.observe(el);
    return () => observer.disconnect();
  }, [ref]);
  return size;
}

export function useFullscreen(ref: RefObject<HTMLElement | null>) {
  const [active, setActive] = useState(false);
  // iPhone não oferece tela cheia para páginas: nesse caso o botão nem aparece
  const supported = useSyncExternalStore(
    () => () => {},
    () => Boolean(document.fullscreenEnabled),
    () => false,
  );
  useEffect(() => {
    const sync = () => setActive(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", sync);
    return () => document.removeEventListener("fullscreenchange", sync);
  }, []);
  const toggle = useCallback(() => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void ref.current?.requestFullscreen().catch(() => {});
  }, [ref]);
  return { active, supported, toggle };
}

const SAVE_DELAY_MS = 800;

/**
 * Página atual, marcadores e salvamento automático. Salva pouco depois de parar de virar página
 * e também ao esconder a aba ou sair do leitor, para a última página lida nunca se perder.
 */
export function useReadingState({
  attachmentId,
  initialPage,
  initialBookmarks,
  total,
}: {
  attachmentId: string;
  initialPage: number;
  initialBookmarks: number[];
  /** 0 enquanto o livro carrega */
  total: number;
}) {
  const [page, setPageRaw] = useState(initialPage);
  const [bookmarks, setBookmarks] = useState(initialBookmarks);
  const saved = useRef(JSON.stringify({ page: initialPage, bookmarks: initialBookmarks }));
  const latest = useRef({ page, bookmarks, total });
  useEffect(() => {
    latest.current = { page, bookmarks, total };
  });

  const setPage = useCallback((next: number) => setPageRaw(Math.min(Math.max(1, Math.round(next)), Math.max(total, 1))), [total]);

  const flush = useCallback(() => {
    const { page: p, bookmarks: b, total: t } = latest.current;
    if (!t) return;
    const current = Math.min(p, t);
    const snapshot = JSON.stringify({ page: current, bookmarks: b });
    if (snapshot === saved.current) return;
    saved.current = snapshot;
    void saveReadingStateAction({ attachmentId, page: current, total: t, bookmarks: b.filter((n) => n <= t) })
      .then((ok) => {
        if (!ok) saved.current = ""; // tenta de novo na próxima mudança
      })
      .catch(() => {
        saved.current = "";
      });
  }, [attachmentId]);

  useEffect(() => {
    if (!total) return;
    const timer = setTimeout(flush, SAVE_DELAY_MS);
    return () => clearTimeout(timer);
  }, [page, bookmarks, total, flush]);

  useEffect(() => {
    const onHide = () => document.visibilityState === "hidden" && flush();
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("pagehide", flush);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("pagehide", flush);
      flush();
    };
  }, [flush]);

  const bookmarked = bookmarks.includes(page);
  const toggleBookmark = useCallback(() => {
    const p = latest.current.page;
    setBookmarks((list) => (list.includes(p) ? list.filter((n) => n !== p) : [...list, p].sort((a, b) => a - b)));
  }, []);
  const removeBookmark = useCallback((n: number) => setBookmarks((list) => list.filter((x) => x !== n)), []);

  return { page, setPage, bookmarks, bookmarked, toggleBookmark, removeBookmark };
}
