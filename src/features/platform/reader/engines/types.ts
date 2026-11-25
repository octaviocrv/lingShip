/**
 * Contrato entre o leitor (interface) e o formato do livro. Hoje só existe o motor de PDF; para
 * EPUB basta criar outro motor que cumpra este contrato (em "páginas" lógicas ou capítulos) e
 * escolhê-lo em `openBook`. A interface do leitor não conhece o formato.
 */
export type PageSize = { width: number; height: number };

export type RenderedPage = {
  /** pronto para ser desenhado; já vem na resolução da tela */
  canvas: HTMLCanvasElement;
  /** tamanho em pixels CSS */
  cssWidth: number;
  cssHeight: number;
};

export type RenderHandle = {
  /** `null` quando o desenho foi cancelado por uma página mais nova */
  result: Promise<RenderedPage | null>;
  cancel: () => void;
};

export type ReaderEngine = {
  kind: "pdf";
  pageCount: number;
  /** tamanho natural da página (1 a pageCount), na unidade do documento */
  pageSize: (page: number) => Promise<PageSize>;
  /** `scale` = pixels CSS por unidade do documento */
  render: (page: number, scale: number) => RenderHandle;
  destroy: () => void;
};
