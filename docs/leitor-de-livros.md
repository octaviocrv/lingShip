# Leitor de livros

Página própria e imersiva: `/plataforma/leitor/[id do anexo]` (`routes.platform.student.reader`).
Código em `src/features/platform/reader/`.

## Decisão: EmbedPDF x pdf.js

O leitor anterior já usava `pdfjs-dist` (modal + canvas). Avaliamos o EmbedPDF (`@embedpdf/react-pdf-viewer`, MIT, PDFium em WASM, peer `react >= 17`):

- Compatível com Next 16 / React 19 (só em Client Component).
- É um visualizador **completo, com interface própria** (barra, temas, impressão, download). Remover
  download/impressão e adotar a identidade da LingShip exigiria desmontar essa interface ou usar os plugins
  "headless", que trazem mais código para manter do que o canvas atual.
- Pacote com cerca de 7,5 MB de WASM e carga do WASM por CDN por padrão (dependência externa, CSP).
- Anotações e EPUB: o EmbedPDF cobre anotações de PDF, mas não EPUB; o progresso e os marcadores
  continuariam sendo nossos.

Conclusão: **não substituir**. Mantemos pdf.js (já instalado) por trás de um contrato (`engines/types.ts`).
Se anotações em PDF virarem prioridade, vale reavaliar o EmbedPDF como motor, sem mexer na interface.

## Estrutura

| Arquivo | Papel |
|---|---|
| `engines/types.ts` | contrato do motor (`ReaderEngine`) |
| `engines/pdf-engine.ts` | motor PDF; `openBook` escolhe o motor (ponto de entrada do EPUB) |
| `hooks.ts` | tela cheia, tamanho do palco, página atual + marcadores + salvamento automático |
| `page-view.tsx` | desenha a página sem piscar |
| `reader-chrome.tsx` / `bookmarks-panel.tsx` | barras e painel de marcadores |
| `reader.tsx` | orquestra: ajuste à tela, zoom, teclado, toque |
| `actions.ts` | server action que salva progresso |

Servidor: `src/server/repositories/reading.ts`. Banco: `reading_progress`
(migração `20261205000000_progresso_de_leitura.sql`, RLS por usuário).

## Comportamento

- A página inteira cabe na tela (sem rolagem); com zoom acima de 100% só o palco rola, sem barra visível.
- Barras somem sozinhas e voltam com movimento/toque. Toque nas bordas ou deslizar vira a página.
- Teclado: ← → PageUp PageDown Espaço, Home/End, + − 0, F tela cheia, B marcar, M marcadores, Esc volta.
- Sem botões de baixar/imprimir; Ctrl+P é bloqueado e o leitor some na impressão.
  A URL assinada continua existindo no navegador (necessária para exibir): isto retira a opção da
  interface, não impede quem domina as ferramentas do navegador.
