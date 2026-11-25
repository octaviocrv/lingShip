/**
 * Cálculos do "Meu percurso" a partir dos registros reais. Regras que valem para tudo aqui:
 *   - só contagens, datas, extensões e trechos literais: nada de nota, nível ou "% de domínio";
 *   - todo número tem um critério que cabe numa frase (mostrado na tela, no "Como contamos");
 *   - todo indicador aponta para os registros que o originaram.
 * Funções puras e sem dados de aluno (os dados chegam por parâmetro).
 */
import { productionKindLabel, type ProductionKind, type ReferenceKind } from "@/domain/types";
import { MARKS, markById, sentencesOf, tokensOf, type MarkGroup } from "./language";

/* Entrada (serializável: vai do servidor para o componente do navegador) ---------------------- */

export type PathProduction = {
  id: string;
  date: string | null;
  kind: ProductionKind;
  /** forma exibida ("Fala", "Reconto", "Reportagem"...) */
  form: string;
  title: string | null;
  content: string;
  tags: string[];
  referenceId: string | null;
  sessionId: string | null;
  source: "import" | "student" | "teacher";
  /** versões revisadas ligadas a esta produção (a original nunca muda) */
  revisions: { id: string; content: string; note: string | null }[];
};

export type PathData = {
  firstName: string;
  today: string;
  startedOn: string | null;
  goal: string | null;
  focus: string | null;
  sessions: { id: string; date: string; title: string | null }[];
  productions: PathProduction[];
  media: { id: string; date: string | null; sessionId: string | null; url: string | null; caption: string | null }[];
  references: { id: string; kind: ReferenceKind; title: string }[];
  milestones: { id: string; date: string; title: string; body: string | null; quote: string | null; mediaId: string | null }[];
  activities: { id: string; title: string; dueOn: string | null; createdOn: string; submittedOn: string | null; reviewed: boolean }[];
  courseLessons: { courseId: string; completedOn: string }[];
  courses: { id: string; title: string; lessons: number; done: number }[];
};

/* Datas (aaaa-mm-dd, calendário, sem fuso) ------------------------------------------------------ */

const DAY = 86_400_000;
const toUTC = (d: string) => Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10));
const fromUTC = (t: number) => new Date(t).toISOString().slice(0, 10);
export const addDays = (d: string, n: number) => fromUTC(toUTC(d) + n * DAY);
export const daysBetween = (a: string, b: string) => Math.round((toUTC(b) - toUTC(a)) / DAY);
export const addMonths = (d: string, n: number) => {
  const dt = new Date(toUTC(d));
  dt.setUTCMonth(dt.getUTCMonth() + n);
  return fromUTC(dt.getTime());
};
/** segunda-feira da semana da data */
export const weekStart = (d: string) => addDays(d, -((new Date(toUTC(d)).getUTCDay() + 6) % 7));
export const monthOf = (d: string) => d.slice(0, 7);

export function monthsIn(from: string, to: string): string[] {
  const out: string[] = [];
  let y = +from.slice(0, 4);
  let m = +from.slice(5, 7);
  const ty = +to.slice(0, 4);
  const tm = +to.slice(5, 7);
  while (y < ty || (y === ty && m <= tm)) {
    out.push(`${y}-${String(m).padStart(2, "0")}`);
    if (++m > 12) {
      m = 1;
      y++;
    }
  }
  return out;
}

/* Período ------------------------------------------------------------------------------------------ */

export type PeriodId = "tudo" | "12m" | "6m" | "3m";
export const PERIODS: { id: PeriodId; label: string; short: string; months: number | null }[] = [
  { id: "tudo", label: "Todo o percurso", short: "Tudo", months: null },
  { id: "12m", label: "Últimos 12 meses", short: "12 meses", months: 12 },
  { id: "6m", label: "Últimos 6 meses", short: "6 meses", months: 6 },
  { id: "3m", label: "Últimos 3 meses", short: "3 meses", months: 3 },
];
export const isPeriod = (v: string | null | undefined): v is PeriodId => PERIODS.some((p) => p.id === v);

export type Range = { from: string; to: string };
export type Period = { id: PeriodId; range: Range; previous: Range | null };

/** Primeiro registro com data (o percurso pode ter começado antes do cadastro). */
export function firstRecord(data: PathData): string {
  const dates = [
    data.startedOn,
    ...data.sessions.map((s) => s.date),
    ...data.productions.map((p) => p.date),
    ...data.activities.map((a) => a.submittedOn),
    ...data.courseLessons.map((l) => l.completedOn),
  ].filter((d): d is string => !!d);
  return dates.sort()[0] ?? data.today;
}

export function periodOf(data: PathData, id: PeriodId): Period {
  const start = firstRecord(data);
  const def = PERIODS.find((p) => p.id === id)!;
  if (!def.months) return { id, range: { from: start, to: data.today }, previous: null };
  const from = addDays(addMonths(data.today, -def.months), 1);
  const span = daysBetween(from, data.today) + 1;
  const prevTo = addDays(from, -1);
  return {
    id,
    range: { from: from < start ? start : from, to: data.today },
    // o período anterior só existe se havia percurso antes
    previous: prevTo >= start ? { from: addDays(prevTo, -(span - 1)), to: prevTo } : null,
  };
}

export const inRange = (d: string | null | undefined, r: Range) => !!d && d >= r.from && d <= r.to;

/* Texto: medidas literais ---------------------------------------------------------------------- */

export type TextStats = {
  words: number;
  distinct: number;
  sentences: number;
  /** palavras por frase; null quando o texto não tem frases separadas (fala transcrita corrida) */
  perSentence: number | null;
};

export function textStats(text: string): TextStats {
  const tokens = tokensOf(text);
  const sentences = sentencesOf(text);
  return {
    words: tokens.length,
    distinct: new Set(tokens).size,
    sentences: sentences.length,
    perSentence: sentences.length >= 2 ? tokens.length / sentences.length : null,
  };
}

export const median = (xs: number[]) => {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const mid = s.length >> 1;
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
};
const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);

/* Estruturas encontradas -------------------------------------------------------------------------- */

export type Evidence = { productionId: string; date: string; form: string; sentence: string; found: string[] };

export type MarkUse = {
  id: string;
  group: MarkGroup;
  label: string;
  sample: string;
  /** produções em que aparece (no recorte) */
  productions: number;
  first: string;
  last: string;
  months: string[];
  forms: string[];
  themes: string[];
  /** palavras/trechos distintos encontrados (ex.: but, however) */
  variants: string[];
  evidence: Evidence[];
  /** primeira vez em todo o percurso (para saber se é novo no período) */
  firstEver: string;
};

/** Para cada marca, onde ela aparece. `scope` limita as produções; `all` dá a primeira vez de sempre. */
export function markUses(scope: PathProduction[], all: PathProduction[]): MarkUse[] {
  const firstEver = new Map<string, string>();
  for (const p of all) {
    if (!p.date) continue;
    for (const s of sentencesOf(p.content)) {
      for (const m of MARKS) if (m.find(s).length && (!firstEver.has(m.id) || p.date < firstEver.get(m.id)!)) firstEver.set(m.id, p.date);
    }
  }

  const uses = new Map<string, MarkUse>();
  for (const p of [...scope].filter((x) => x.date).sort((a, b) => a.date!.localeCompare(b.date!))) {
    const seen = new Set<string>();
    for (const sentence of sentencesOf(p.content)) {
      for (const m of MARKS) {
        const found = m.find(sentence);
        if (!found.length) continue;
        const u =
          uses.get(m.id) ??
          ({
            id: m.id, group: m.group, label: m.label, sample: m.sample, productions: 0, first: p.date!, last: p.date!,
            months: [], forms: [], themes: [], variants: [], evidence: [], firstEver: firstEver.get(m.id) ?? p.date!,
          } satisfies MarkUse);
        if (!seen.has(m.id)) {
          seen.add(m.id);
          u.productions++;
          u.last = p.date!;
          if (!u.months.includes(monthOf(p.date!))) u.months.push(monthOf(p.date!));
          if (!u.forms.includes(p.form)) u.forms.push(p.form);
          for (const t of p.tags) if (!u.themes.includes(t)) u.themes.push(t);
        }
        for (const f of found) {
          const v = f.toLowerCase().replace(/’/g, "'");
          if (!u.variants.includes(v)) u.variants.push(v);
        }
        u.evidence.push({ productionId: p.id, date: p.date!, form: p.form, sentence, found });
        uses.set(m.id, u);
      }
    }
  }
  return MARKS.map((m) => uses.get(m.id)).filter((u): u is MarkUse => !!u);
}

/** "Apareceu e não voltou": uma produção só e a última vez há mais de 60 dias. */
export const NOT_BACK_DAYS = 60;
export const notBack = (u: MarkUse, today: string) => u.productions === 1 && daysBetween(u.last, today) > NOT_BACK_DAYS;
export const revisited = (u: MarkUse) => u.months.length >= 2;
export const transferred = (u: MarkUse) => u.forms.length >= 2;

/* Frequência e dedicação ---------------------------------------------------------------------------- */

export type DayEventKind = "encontro" | "producao" | "entrega" | "curso";
export const dayEventLabel: Record<DayEventKind, string> = {
  encontro: "Encontro com a Vanessa",
  producao: "Produção registrada por você",
  entrega: "Atividade entregue",
  curso: "Aula de curso concluída",
};
export type DayEvent = { kind: DayEventKind; label: string; ref: string };

export function dayEvents(data: PathData, r: Range): Map<string, DayEvent[]> {
  const map = new Map<string, DayEvent[]>();
  const add = (d: string | null, e: DayEvent) => {
    if (!inRange(d, r)) return;
    map.set(d!, [...(map.get(d!) ?? []), e]);
  };
  for (const s of data.sessions) add(s.date, { kind: "encontro", label: s.title ?? "Encontro", ref: s.date });
  for (const p of data.productions)
    if (p.source === "student") add(p.date, { kind: "producao", label: p.title ?? p.form, ref: p.id });
  for (const a of data.activities) add(a.submittedOn, { kind: "entrega", label: a.title, ref: a.id });
  const courseTitle = new Map(data.courses.map((c) => [c.id, c.title]));
  for (const l of data.courseLessons) add(l.completedOn, { kind: "curso", label: courseTitle.get(l.courseId) ?? "Curso", ref: l.courseId });
  return map;
}

export type Regularity = {
  weeks: number;
  weeksWithSession: number;
  /** maior sequência de semanas seguidas com encontro */
  longestRun: number;
  /** intervalo mais comum entre encontros (mediana, em dias) */
  typicalGap: number | null;
  /** maior pausa entre dois encontros (dias) e quando foi */
  longestPause: { days: number; from: string; to: string } | null;
  /** dias desde o último encontro (até hoje) */
  sinceLast: number | null;
};

export function regularity(sessionDates: string[], r: Range): Regularity {
  const dates = [...new Set(sessionDates.filter((d) => inRange(d, r)))].sort();
  const first = weekStart(r.from);
  const weeks = Math.floor(daysBetween(first, weekStart(r.to)) / 7) + 1;
  const sessionWeeks = new Set(dates.map(weekStart));
  let longestRun = 0;
  let run = 0;
  for (let i = 0; i < weeks; i++) {
    if (sessionWeeks.has(addDays(first, i * 7))) longestRun = Math.max(longestRun, ++run);
    else run = 0;
  }
  const gaps = dates.slice(1).map((d, i) => ({ days: daysBetween(dates[i], d), from: dates[i], to: d }));
  const longest = gaps.reduce<Regularity["longestPause"]>((a, g) => (!a || g.days > a.days ? g : a), null);
  return {
    weeks,
    weeksWithSession: sessionWeeks.size,
    longestRun,
    typicalGap: median(gaps.map((g) => g.days)),
    longestPause: longest,
    sinceLast: dates.length ? daysBetween(dates.at(-1)!, r.to) : null,
  };
}

/* Evolução dos textos, mês a mês ------------------------------------------------------------------ */

export type MonthPoint = { month: string; productions: number; words: number | null; distinct: number | null; perSentence: number | null };

export function monthlyText(originals: PathProduction[], r: Range): MonthPoint[] {
  return monthsIn(r.from, r.to).map((month) => {
    const list = originals.filter((p) => p.date && monthOf(p.date) === month && inRange(p.date, r)).map((p) => textStats(p.content));
    return {
      month,
      productions: list.length,
      words: median(list.map((s) => s.words)),
      distinct: median(list.map((s) => s.distinct)),
      perSentence: mean(list.map((s) => s.perSentence).filter((x): x is number => x !== null)),
    };
  });
}

/** Primeiras e mais recentes do recorte (até 5 de cada lado, sem sobrepor). */
export function firstVsRecent(originals: PathProduction[]) {
  const dated = originals.filter((p) => p.date).sort((a, b) => a.date!.localeCompare(b.date!));
  const n = Math.min(5, Math.floor(dated.length / 2));
  if (n < 2) return null;
  const pick = (list: PathProduction[]) => {
    const st = list.map((p) => textStats(p.content));
    return {
      n,
      from: list[0].date!,
      to: list.at(-1)!.date!,
      words: median(st.map((s) => s.words))!,
      distinct: median(st.map((s) => s.distinct))!,
    };
  };
  return { first: pick(dated.slice(0, n)), recent: pick(dated.slice(-n)) };
}

/** Palavras diferentes acumuladas ao longo do tempo (formas de palavra: go e went contam separado). */
export function cumulativeVocabulary(originals: PathProduction[], r: Range) {
  const seen = new Set<string>();
  const byMonth = new Map<string, { total: number; added: number }>();
  for (const p of originals.filter((x) => x.date).sort((a, b) => a.date!.localeCompare(b.date!))) {
    let added = 0;
    for (const t of tokensOf(p.content)) {
      if (!seen.has(t)) {
        seen.add(t);
        added++;
      }
    }
    const m = monthOf(p.date!);
    const cur = byMonth.get(m) ?? { total: 0, added: 0 };
    byMonth.set(m, { total: seen.size, added: cur.added + added });
  }
  let last = 0;
  // antes do recorte: total acumulado até ali (o gráfico parte dele, não do zero)
  for (const [m, v] of [...byMonth.entries()].sort()) if (m < monthOf(r.from)) last = v.total;
  return monthsIn(r.from, r.to).map((month) => {
    const v = byMonth.get(month);
    if (v) last = v.total;
    return { month, total: last, added: v?.added ?? 0 };
  });
}

/* Formas de comunicação --------------------------------------------------------------------------- */

export type FormShare = { form: string; kind: ProductionKind; count: number; first: string; isNew: boolean };

export function formShares(scope: PathProduction[], all: PathProduction[], r: Range, wholePath: boolean): FormShare[] {
  const firstEver = new Map<string, string>();
  for (const p of all) if (p.date && (!firstEver.has(p.form) || p.date < firstEver.get(p.form)!)) firstEver.set(p.form, p.date);
  const map = new Map<string, FormShare>();
  for (const p of scope) {
    const f = map.get(p.form) ?? { form: p.form, kind: p.kind, count: 0, first: firstEver.get(p.form) ?? p.date ?? "", isNew: false };
    f.count++;
    f.isNew = !wholePath && inRange(f.first, r);
    map.set(p.form, f);
  }
  return [...map.values()].sort((a, b) => b.count - a.count || a.first.localeCompare(b.first));
}

/* Atividades -------------------------------------------------------------------------------------- */

export function activitySummary(data: PathData, r: Range) {
  const scoped = data.activities.filter((a) => inRange(a.createdOn, r) || inRange(a.submittedOn, r));
  const delivered = scoped.filter((a) => a.submittedOn);
  const waiting = data.activities.filter((a) => !a.submittedOn);
  return {
    total: scoped.length,
    delivered: delivered.length,
    reviewed: delivered.filter((a) => a.reviewed).length,
    onTime: delivered.filter((a) => a.dueOn && a.submittedOn! <= a.dueOn).length,
    withDue: delivered.filter((a) => a.dueOn).length,
    // "aguardando" é sempre o estado de hoje, independente do recorte
    waiting: waiting
      .map((a) => ({ ...a, overdue: !!a.dueOn && a.dueOn < data.today }))
      .sort((a, b) => (a.dueOn ?? "9999").localeCompare(b.dueOn ?? "9999")),
  };
}

/* Versões revisadas: o que ficou igual ---------------------------------------------------------- */

/** Palavras do texto do aluno que continuam, na mesma ordem, na versão revisada (LCS por palavra). */
export function keptWords(original: string, revised: string) {
  const a = tokensOf(original);
  const b = tokensOf(revised);
  if (!a.length || a.length * b.length > 400_000) return null;
  let prev = new Uint16Array(b.length + 1);
  for (let i = a.length - 1; i >= 0; i--) {
    const cur = new Uint16Array(b.length + 1);
    for (let j = b.length - 1; j >= 0; j--) cur[j] = a[i] === b[j] ? prev[j + 1] + 1 : Math.max(prev[j], cur[j + 1]);
    prev = cur;
  }
  return { kept: prev[0], total: a.length, revisedTotal: b.length };
}

/* Marcos ------------------------------------------------------------------------------------------- */

export type Moment = {
  id: string;
  date: string;
  title: string;
  body: string | null;
  quote: string | null;
  photo: string | null;
  /** escrito pela Vanessa ou identificado a partir dos registros */
  origin: "vanessa" | "registro";
  href?: { view: "producoes" | "encontros" | "linguagem"; params?: Record<string, string>; hash?: string };
};

/** Marcos da Vanessa + "primeiras vezes" que os próprios registros mostram (com critério explícito). */
export function moments(data: PathData, originals: PathProduction[]): Moment[] {
  const out: Moment[] = data.milestones.map((m) => ({
    id: m.id,
    date: m.date,
    title: m.title,
    body: m.body,
    quote: m.quote,
    photo: m.mediaId ? (data.media.find((x) => x.id === m.mediaId)?.url ?? null) : null,
    origin: "vanessa",
    href: { view: "encontros", hash: `encontro-${m.date}` },
  }));
  const dated = originals.filter((p) => p.date).sort((a, b) => a.date!.localeCompare(b.date!));
  const seenForms = new Set<string>();
  for (const p of dated) {
    if (seenForms.has(p.form)) continue;
    seenForms.add(p.form);
    if (seenForms.size === 1) continue; // a primeira produção de todas já é o começo do percurso
    out.push({
      id: `forma-${p.form}`,
      date: p.date!,
      title: `Primeira produção em ${p.form.toLowerCase()}`,
      body: p.title && p.title.toLowerCase() !== p.form.toLowerCase() ? p.title : null,
      quote: null,
      photo: null,
      origin: "registro",
      href: { view: "producoes", params: { tipo: p.form } },
    });
  }
  const firstOwn = dated.find((p) => p.source === "student");
  if (firstOwn)
    out.push({ id: "propria", date: firstOwn.date!, title: "Primeira produção registrada por você", body: null, quote: null, photo: null, origin: "registro", href: { view: "producoes" } });
  const firstRev = dated.find((p) => p.revisions.length);
  if (firstRev)
    out.push({ id: "revisao", date: firstRev.date!, title: "Primeira versão revisada ao lado da sua", body: firstRev.title, quote: null, photo: null, origin: "registro", href: { view: "producoes" } });
  const firstDelivery = data.activities.map((a) => a.submittedOn).filter((d): d is string => !!d).sort()[0];
  if (firstDelivery) out.push({ id: "entrega", date: firstDelivery, title: "Primeira atividade entregue", body: null, quote: null, photo: null, origin: "registro" });
  const firstLesson = data.courseLessons.map((l) => l.completedOn).sort()[0];
  if (firstLesson) out.push({ id: "curso", date: firstLesson, title: "Primeira aula de curso concluída", body: null, quote: null, photo: null, origin: "registro" });
  return out.sort((a, b) => a.date.localeCompare(b.date) || (a.origin === "vanessa" ? -1 : 1));
}

/* Rótulos ---------------------------------------------------------------------------------------- */

export const kindOrder: ProductionKind[] = ["speaking", "writing", "retelling", "argument", "storytelling", "listening", "other"];
export { productionKindLabel, markById };

/* Encontro a encontro ------------------------------------------------------------------------------- */

export type SessionRow = {
  id: string;
  date: string;
  title: string | null;
  productions: number;
  forms: { form: string; kind: ProductionKind }[];
  /** soma das palavras das produções do encontro */
  words: number;
  /** palavras diferentes no encontro (todas as produções juntas) */
  distinct: number;
  /** palavras usadas pela primeira vez em todo o percurso neste encontro */
  newWords: number;
  perSentence: number | null;
  /** recursos da língua diferentes que aparecem no encontro */
  marks: number;
  /** diferença de palavras para o encontro anterior com produção */
  deltaWords: number | null;
};

/**
 * Uma linha por encontro com produção. "Palavras novas" olha o percurso inteiro (uma palavra só
 * é nova na primeira vez em que aparece), por isso é calculado antes do recorte.
 */
export function sessionRows(data: PathData, r: Range): SessionRow[] {
  const bySession = new Map<string, PathProduction[]>();
  for (const p of data.productions) if (p.sessionId) bySession.set(p.sessionId, [...(bySession.get(p.sessionId) ?? []), p]);
  const seen = new Set<string>();
  const rows: SessionRow[] = [];
  let prevWords: number | null = null;
  for (const s of [...data.sessions].sort((a, b) => a.date.localeCompare(b.date))) {
    const list = bySession.get(s.id) ?? [];
    if (!list.length) continue;
    const tokens = list.flatMap((p) => tokensOf(p.content));
    let newWords = 0;
    for (const t of new Set(tokens)) if (!seen.has(t)) newWords++;
    for (const t of tokens) seen.add(t);
    const sentences = list.flatMap((p) => sentencesOf(p.content));
    const marks = new Set(sentences.flatMap((sen) => MARKS.filter((m) => m.find(sen).length).map((m) => m.id)));
    const forms = [...new Map(list.map((p) => [p.form, { form: p.form, kind: p.kind }])).values()];
    const row: SessionRow = {
      id: s.id,
      date: s.date,
      title: s.title,
      productions: list.length,
      forms,
      words: tokens.length,
      distinct: new Set(tokens).size,
      newWords,
      perSentence: sentences.length >= 2 ? tokens.length / sentences.length : null,
      marks: marks.size,
      deltaWords: prevWords === null ? null : tokens.length - prevWords,
    };
    prevWords = tokens.length;
    if (inRange(s.date, r)) rows.push(row);
  }
  return rows;
}

/** Média móvel simples (janela de `n` valores anteriores, incluindo o atual). */
export function movingAverage(values: (number | null)[], n = 3): (number | null)[] {
  return values.map((_, i) => {
    const w = values.slice(Math.max(0, i - n + 1), i + 1).filter((v): v is number => v !== null);
    return w.length >= Math.min(n, i + 1) && w.length ? w.reduce((a, b) => a + b, 0) / w.length : null;
  });
}

/* Recursos da língua em tabela -------------------------------------------------------------------- */

export type MarkStat = MarkUse & {
  /** fatia das produções do recorte em que aparece (0 a 1) */
  share: number;
  /** presença na 1ª e na 2ª metade das produções do recorte (ordem de data); null com menos de 4 produções */
  trend: { before: number; after: number } | null;
  /** produções por mês com o recurso, para o minigráfico */
  perMonth: { month: string; n: number; total: number }[];
};

export function markStats(scope: PathProduction[], all: PathProduction[], r: Range): MarkStat[] {
  const dated = scope.filter((p) => p.date).sort((a, b) => a.date!.localeCompare(b.date!));
  const uses = markUses(dated, all);
  const half = Math.floor(dated.length / 2);
  const firstIds = new Set(dated.slice(0, half).map((p) => p.id));
  const secondIds = new Set(dated.slice(dated.length - half).map((p) => p.id));
  const months = monthsIn(r.from, r.to);
  const totalByMonth = new Map(months.map((m) => [m, dated.filter((p) => monthOf(p.date!) === m).length]));
  return uses.map((u) => {
    const ids = new Set(u.evidence.map((e) => e.productionId));
    const count = (set: Set<string>) => [...set].filter((id) => ids.has(id)).length;
    return {
      ...u,
      share: dated.length ? ids.size / dated.length : 0,
      trend: dated.length >= 4 ? { before: count(firstIds) / half, after: count(secondIds) / half } : null,
      perMonth: months.map((m) => ({
        month: m,
        n: new Set(u.evidence.filter((e) => monthOf(e.date) === m).map((e) => e.productionId)).size,
        total: totalByMonth.get(m) ?? 0,
      })),
    };
  });
}
