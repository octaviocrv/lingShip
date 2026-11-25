import type { PDFDocumentProxy } from "pdfjs-dist";
import type { PageSize, ReaderEngine, RenderHandle } from "./types";

/** Limite da densidade de pixels: telas 3x gastariam memória à toa sem ganho visível na leitura. */
const MAX_DPR = 2;

/** Abre um PDF (pdf.js, carregado só quando o leitor abre). */
export async function openPdf(url: string): Promise<ReaderEngine> {
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).toString();
  const response = await fetch(url);
  if (!response.ok) throw new Error(`PDF indisponível (${response.status})`);
  const doc: PDFDocumentProxy = await pdfjs.getDocument({ data: await response.arrayBuffer() }).promise;
  const sizes = new Map<number, PageSize>();

  return {
    kind: "pdf",
    pageCount: doc.numPages,
    async pageSize(page) {
      const known = sizes.get(page);
      if (known) return known;
      const view = (await doc.getPage(page)).getViewport({ scale: 1 });
      const size = { width: view.width, height: view.height };
      sizes.set(page, size);
      return size;
    },
    render(page, scale): RenderHandle {
      let cancelled = false;
      let task: { cancel: () => void } | null = null;
      const result = (async () => {
        const p = await doc.getPage(page);
        if (cancelled) return null;
        const dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
        const viewport = p.getViewport({ scale: scale * dpr });
        // desenha fora da tela e só então troca: a página antiga fica visível até a nova estar pronta
        const canvas = document.createElement("canvas");
        canvas.width = Math.ceil(viewport.width);
        canvas.height = Math.ceil(viewport.height);
        const context = canvas.getContext("2d");
        if (!context) return null;
        const render = p.render({ canvasContext: context, viewport });
        task = render;
        try {
          await render.promise;
        } catch {
          return null; // cancelado (RenderingCancelledException) ou falha: o leitor mantém a página anterior
        }
        return { canvas, cssWidth: viewport.width / dpr, cssHeight: viewport.height / dpr };
      })();
      return {
        result,
        cancel: () => {
          cancelled = true;
          task?.cancel();
        },
      };
    },
    destroy: () => void doc.destroy(),
  };
}

/** Ponto único para escolher o motor pelo formato. EPUB entra aqui quando existir. */
export function openBook(url: string): Promise<ReaderEngine> {
  return openPdf(url);
}
