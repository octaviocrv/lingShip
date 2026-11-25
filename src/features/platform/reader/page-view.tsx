"use client";

import { useEffect, useRef } from "react";
import type { ReaderEngine } from "./engines/types";

/**
 * Desenha uma página já no tamanho final. Troca a imagem só quando a nova está pronta (sem piscar)
 * e cancela o desenho anterior se a pessoa já virou de novo.
 */
export function PageView({
  engine,
  page,
  scale,
  width,
  height,
  onReady,
}: {
  engine: ReaderEngine;
  page: number;
  scale: number;
  /** tamanho em pixels CSS que a página ocupa (reserva o espaço antes de desenhar) */
  width: number;
  height: number;
  onReady?: () => void;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const ready = useRef(onReady);
  useEffect(() => {
    ready.current = onReady;
  });

  useEffect(() => {
    if (scale <= 0) return;
    const handle = engine.render(page, scale);
    let live = true;
    void handle.result.then((out) => {
      const el = ref.current;
      if (!live || !out || !el) return;
      el.width = out.canvas.width;
      el.height = out.canvas.height;
      el.getContext("2d")?.drawImage(out.canvas, 0, 0);
      ready.current?.();
    });
    return () => {
      live = false;
      handle.cancel();
    };
  }, [engine, page, scale]);

  return (
    <canvas
      ref={ref}
      role="img"
      aria-label={`Página ${page}`}
      style={{ width, height }}
      onContextMenu={(e) => e.preventDefault()}
      className="block max-w-none select-none rounded-[3px] bg-white shadow-[0_18px_60px_rgb(43_33_64/0.16)] ring-1 ring-midnight/5"
    />
  );
}
