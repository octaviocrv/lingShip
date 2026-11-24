/**
 * Leituras do percurso a partir dos registros reais. Nada aqui é nota, porcentagem ou meta:
 * são formas de o aluno enxergar o que já fez (o que produziu, de que jeitos, sobre o quê, e
 * como uma produção antiga conversa com uma recente). Funções puras, sem dados de aluno.
 */
import { productionKindLabel, type Production, type StudentMedia, type StudyReference } from "@/domain/types";

/* Formas de produção ----------------------------------------------------------------------- */

/** Rótulos do registro que merecem nome próprio (o resto usa o tipo da produção). */
const formByLabel: Record<string, string> = {
  reporting: "Reportagem",
  transforming: "Transformação",
};

export const HANDWRITTEN = "Escrita à mão";

export function formOf(p: Production): string {
  const byLabel = p.title ? formByLabel[p.title.trim().toLowerCase()] : undefined;
  return byLabel ?? productionKindLabel[p.kind];
}

/** Ordem de exibição das formas (as que não estão aqui vão para o fim). */
const formOrder = ["Fala", "Escrita", HANDWRITTEN, "Reconto", "Argumentação", "História", "Reportagem", "Transformação", "Escuta", "Outros"];

/* Originais e revisões --------------------------------------------------------------------- */

export function splitRevisions(productions: Production[]) {
  const originals = productions.filter((p) => !p.revisionOf);
  const revisions = new Map<string, Production[]>();
  for (const p of productions) {
    if (p.revisionOf) revisions.set(p.revisionOf, [...(revisions.get(p.revisionOf) ?? []), p]);
  }
  return { originals, revisions };
}

export const wordCount = (text: string) => (text.match(/[\p{L}\p{N}'’]+/gu) ?? []).length;

/* Meses ------------------------------------------------------------------------------------- */

export const monthKey = (iso: string) => iso.slice(0, 7);

export function monthsBetween(from: string, to: string): string[] {
  const out: string[] = [];
  let [y, m] = from.split("-").map(Number);
  const [ty, tm] = to.split("-").map(Number);
  while (y < ty || (y === ty && m <= tm)) {
    out.push(`${y}-${String(m).padStart(2, "0")}`);
    m++;
    if (m > 12) {
      m = 1;
      y++;
    }
  }
  return out;
}

/** "11 meses", "1 ano e 2 meses" entre duas datas aaaa-mm-dd. */
export function durationLabel(from: string, to: string): string {
  const [fy, fm, fd] = from.split("-").map(Number);
  const [ty, tm, td] = to.split("-").map(Number);
  let months = (ty - fy) * 12 + (tm - fm) - (td < fd ? 1 : 0);
  if (months < 1) return "menos de um mês";
  const years = Math.floor(months / 12);
  months %= 12;
  const y = years ? `${years} ${years === 1 ? "ano" : "anos"}` : "";
  const m = months ? `${months} ${months === 1 ? "mês" : "meses"}` : "";
  return [y, m].filter(Boolean).join(" e ");
}

/* Repertório: que formas aparecem em cada mês ------------------------------------------------- */

export type RepertoireRow = { form: string; first: string; total: number; byMonth: Record<string, number> };

export function repertoire(originals: Production[], media: StudentMedia[], months: string[]) {
  const rows = new Map<string, RepertoireRow>();
  const add = (form: string, date: string | null) => {
    if (!date) return;
    const row = rows.get(form) ?? { form, first: date, total: 0, byMonth: {} };
    row.total++;
    if (date < row.first) row.first = date;
    row.byMonth[monthKey(date)] = (row.byMonth[monthKey(date)] ?? 0) + 1;
    rows.set(form, row);
  };
  for (const p of originals) add(formOf(p), p.occurredOn);
  for (const m of media) add(HANDWRITTEN, m.date);

  const rank = (f: string) => (formOrder.includes(f) ? formOrder.indexOf(f) : formOrder.length);
  const list = [...rows.values()].sort((a, b) => a.first.localeCompare(b.first) || rank(a.form) - rank(b.form));
  return { months, rows: list };
}

/* Temas --------------------------------------------------------------------------------------- */

export type Theme = { tag: string; count: number; first: string | null; last: string | null };

export function themes(originals: Production[]): Theme[] {
  const map = new Map<string, Theme>();
  for (const p of originals) {
    for (const tag of p.tags) {
      const t = map.get(tag) ?? { tag, count: 0, first: null, last: null };
      t.count++;
      if (p.occurredOn) {
        if (!t.first || p.occurredOn < t.first) t.first = p.occurredOn;
        if (!t.last || p.occurredOn > t.last) t.last = p.occurredOn;
      }
      map.set(tag, t);
    }
  }
  return [...map.values()].sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag));
}

/* Leituras e vídeos: o fio de cada referência ao longo do tempo ------------------------------- */

export type ThreadItem =
  | { type: "production"; date: string | null; production: Production }
  | { type: "media"; date: string | null; media: StudentMedia };

export type ReferenceThread = { reference: StudyReference; items: ThreadItem[]; first: string | null; last: string | null };

export function referenceThreads(references: StudyReference[], originals: Production[], media: StudentMedia[]): ReferenceThread[] {
  return references
    .map((reference) => {
      const items: ThreadItem[] = [
        ...originals.filter((p) => p.referenceId === reference.id).map((p) => ({ type: "production" as const, date: p.occurredOn, production: p })),
        ...media.filter((m) => m.referenceId === reference.id).map((m) => ({ type: "media" as const, date: m.date, media: m })),
      ].sort((a, b) => (a.date ?? "").localeCompare(b.date ?? ""));
      const dates = items.map((i) => i.date).filter((d): d is string => !!d);
      return { reference, items, first: dates[0] ?? null, last: dates.at(-1) ?? null };
    })
    .filter((t) => t.items.length > 0)
    .sort((a, b) => b.items.length - a.items.length || (b.last ?? "").localeCompare(a.last ?? ""));
}

/* Antes e agora --------------------------------------------------------------------------------- */

/**
 * Par sugerido para comparar: a primeira produção registrada e a mais recente do mesmo tipo
 * que fala de um tema em comum (senão, a mais recente do mesmo tipo). O aluno pode trocar.
 */
export function suggestedComparison(originals: Production[]): [Production, Production] | null {
  const dated = originals.filter((p) => p.occurredOn).sort((a, b) => a.occurredOn!.localeCompare(b.occurredOn!) || a.position - b.position);
  const first = dated[0];
  if (!first) return null;
  const later = dated.filter((p) => p.kind === first.kind && p.sessionId !== first.sessionId && p.occurredOn! > first.occurredOn!).reverse();
  const pick = later.find((p) => p.tags.some((t) => first.tags.includes(t))) ?? later[0];
  return pick ? [first, pick] : null;
}

/* O que mudou entre a versão do aluno e a revisada ---------------------------------------------- */

export type DiffPart = { text: string; changed: boolean };

/**
 * Marca, na versão revisada, as palavras que não estavam na versão do aluno (LCS por palavra).
 * Serve só para enxergar a mudança; o texto de nenhuma das duas é alterado.
 */
export function revisedDiff(original: string, revised: string): DiffPart[] {
  const tokenize = (s: string) => s.split(/(\s+)/).filter((t) => t.length > 0);
  const norm = (t: string) => t.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
  const a = tokenize(original).filter((t) => !/^\s+$/.test(t)).map(norm);
  const bTokens = tokenize(revised);
  const bWords = bTokens.map((t, i) => ({ t, i })).filter(({ t }) => !/^\s+$/.test(t));
  const b = bWords.map(({ t }) => norm(t));

  if (a.length * b.length > 400_000) return [{ text: revised, changed: false }]; // texto grande demais: sem destaque

  // tabela LCS
  const dp: Uint16Array[] = Array.from({ length: a.length + 1 }, () => new Uint16Array(b.length + 1));
  for (let i = a.length - 1; i >= 0; i--) {
    for (let j = b.length - 1; j >= 0; j--) {
      dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }
  const kept = new Set<number>();
  let i = 0;
  let j = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      kept.add(j);
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) i++;
    else j++;
  }

  const changedToken = new Set(bWords.filter((_, k) => !kept.has(k) && b[k] !== "").map(({ i: idx }) => idx));
  const parts: DiffPart[] = [];
  bTokens.forEach((t, idx) => {
    const changed = changedToken.has(idx);
    const last = parts.at(-1);
    // espaços entre duas palavras alteradas entram no mesmo trecho destacado
    const isSpace = /^\s+$/.test(t);
    const joinsChange = isSpace && last?.changed && changedToken.has(idx + 1);
    const flag = changed || !!joinsChange;
    if (last && last.changed === flag) last.text += t;
    else parts.push({ text: t, changed: flag });
  });
  return parts;
}

/* Argumentação em etapas ------------------------------------------------------------------------ */

const STEP = /^(Opinion|Defense|Defence|Discussion|Argument|Conclusion|Example|Counterargument)\s*:\s*/i;

/** Se o texto vem em etapas ("Opinion: ...", "Defense: ..."), devolve as etapas; senão, null. */
export function argumentSteps(text: string): { step: string; text: string }[] | null {
  const paragraphs = text.split(/\n+/).map((l) => l.trim()).filter(Boolean);
  const steps = paragraphs.filter((l) => STEP.test(l));
  if (steps.length < 2 || steps.length !== paragraphs.length) return null;
  return paragraphs.map((l) => {
    const m = STEP.exec(l)!;
    return { step: m[1], text: l.slice(m[0].length) };
  });
}
