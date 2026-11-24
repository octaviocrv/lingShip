/**
 * Leitura dos arquivos de acompanhamento dos alunos (.docx), um por aluno.
 *
 * Formato observado nos arquivos reais:
 *   Student: Nome                         <- 1ª linha
 *   <linhas soltas>                       <- perfil/observações da professora (opcional)
 *   12/03/2026                            <- data do encontro
 *   Speaking:                             <- tipo de atividade (Speaking, Writing, Retelling...)
 *   <texto produzido pelo aluno>          <- uma ou mais linhas
 *
 * Este módulo NÃO contém nenhum dado de aluno: só lê o que for apontado em tempo de execução.
 */
import { unzipSync, strFromU8 } from "fflate";
import { readFileSync } from "node:fs";

export type ProductionKind = "speaking" | "writing" | "retelling" | "listening" | "storytelling" | "other";

export type ParsedProduction = { kind: ProductionKind; label: string; content: string };
export type ParsedSession = { date: string; productions: ParsedProduction[] };
export type ParsedNote = { topic: string; body: string };

export type ParsedDocument = {
  /** nome como está em "Student:", ou null se o arquivo não tem o cabeçalho */
  studentName: string | null;
  notes: ParsedNote[];
  sessions: ParsedSession[];
  /** produções sem data (antes da primeira data, ou arquivos sem datas) */
  undated: ParsedProduction[];
  imageCount: number;
  warnings: string[];
};

const DATE_LINE = /^(\d{1,2})\/(\d{1,2})\/(\d{2}|\d{4})\b/;
const LABEL_LINE = /^[A-Za-zÀ-ÿ][A-Za-zÀ-ÿ ]{1,28}:$/;

const kindByLabel: [RegExp, ProductionKind][] = [
  [/retell|retteling|reporting|^report$/i, "retelling"],
  [/storytelling/i, "storytelling"],
  [/writing|dissert/i, "writing"],
  [/listening/i, "listening"],
  [/speaking|argument|defending|convincing|discussing|interpretation|perception/i, "speaking"],
];

export function kindFromLabel(label: string): ProductionKind {
  const hit = kindByLabel.find(([re]) => re.test(label));
  return hit ? hit[1] : "other";
}

function decodeEntities(text: string): string {
  return text
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#x([0-9a-f]+);/gi, (_, h: string) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d: string) => String.fromCodePoint(parseInt(d, 10)))
    .replace(/&amp;/g, "&");
}

/** Texto do .docx em linhas (uma por parágrafo). */
export function readDocxLines(path: string): { lines: string[]; imageCount: number } {
  const files = unzipSync(new Uint8Array(readFileSync(path)));
  const xml = strFromU8(files["word/document.xml"]);
  const imageCount = Object.keys(files).filter((name) => name.startsWith("word/media/")).length;

  const text = xml
    .replace(/<w:tab\/>/g, "\t")
    .replace(/<w:br\/>/g, "\n")
    .replace(/<\/w:p>/g, "\n")
    .replace(/<[^>]+>/g, "");

  const lines = decodeEntities(text)
    .split("\n")
    .map((line) => line.replace(/\s+$/g, "").replace(/^\s+/, ""));
  return { lines, imageCount };
}

/** dd/mm/aaaa (ou dd/mm/aa) -> aaaa-mm-dd; null se a data for inválida. */
export function toIsoDate(day: string, month: string, year: string): string | null {
  const y = year.length === 2 ? 2000 + Number(year) : Number(year);
  const m = Number(month);
  const d = Number(day);
  const date = new Date(Date.UTC(y, m - 1, d));
  if (date.getUTCFullYear() !== y || date.getUTCMonth() !== m - 1 || date.getUTCDate() !== d) return null;
  return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

export function parseDocument(path: string): ParsedDocument {
  const { lines, imageCount } = readDocxLines(path);
  const warnings: string[] = [];
  const notes: ParsedNote[] = [];
  const sessions: ParsedSession[] = [];
  const undated: ParsedProduction[] = [];

  let studentName: string | null = null;
  let session: ParsedSession | null = null;
  let current: { label: string; kind: ProductionKind; buffer: string[] } | null = null;
  // Arquivos sem "Student:" na 1ª linha (ex.: material de preparação) não têm cabeçalho de perfil.
  const firstLine = lines.find((line) => line.length > 0) ?? "";
  let seenContent = !/^student\s*:/i.test(firstLine); // já passou do cabeçalho?

  const flush = () => {
    if (!current) return;
    const content = current.buffer.join("\n").trim();
    if (content) {
      const production = { kind: current.kind, label: current.label, content };
      (session ? session.productions : undated).push(production);
    }
    current = null;
  };

  for (const line of lines) {
    if (!line) continue;

    const header = /^student\s*:\s*(.+)$/i.exec(line);
    if (header && !seenContent && studentName === null) {
      studentName = header[1].trim();
      continue;
    }

    const date = DATE_LINE.exec(line);
    if (date) {
      flush();
      seenContent = true;
      const iso = toIsoDate(date[1], date[2], date[3]);
      if (!iso) {
        warnings.push(`data inválida ignorada: "${line.slice(0, 20)}"`);
        session = null;
        continue;
      }
      session = { date: iso, productions: [] };
      sessions.push(session);
      continue;
    }

    if (LABEL_LINE.test(line)) {
      flush();
      seenContent = true;
      const label = line.slice(0, -1).trim();
      current = { label, kind: kindFromLabel(label), buffer: [] };
      continue;
    }

    if (!seenContent) {
      // linhas do cabeçalho: perfil/observações da professora
      const field = /^([^:]{3,40}):\s*(.+)$/.exec(line);
      notes.push(field ? { topic: field[1].trim(), body: field[2].trim() } : { topic: "perfil", body: line });
      continue;
    }

    if (!current) current = { label: "Sem tipo informado", kind: "other", buffer: [] };
    current.buffer.push(line);
  }
  flush();

  return { studentName, notes, sessions, undated, imageCount, warnings };
}
