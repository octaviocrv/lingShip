/**
 * Agenda das aulas particulares: calcula as aulas a partir da regra (horários fixos) e das
 * exceções (cancelada, remarcada, extra). Tudo em America/Sao_Paulo, qualquer que seja o fuso
 * do servidor (a Vercel roda em UTC) ou do navegador. Funções puras: sem banco, sem React.
 *
 * Datas de calendário são "aaaa-mm-dd"; instantes viajam como texto ISO (UTC).
 */
export const TZ = "America/Sao_Paulo";

export type LessonSlot = {
  id: string;
  studentId: string;
  /** 0 = domingo ... 6 = sábado */
  weekday: number;
  /** "HH:MM" (horário de Brasília) */
  startTime: string;
  durationMin: number;
  /** 1 = toda semana, 2 = quinzenal... */
  everyWeeks: number;
  /** data de uma semana em que o horário vale (referência para quinzenal etc.) */
  anchorDate: string;
  active: boolean;
};

export type LessonChange = {
  id: string;
  studentId: string;
  kind: "cancelled" | "moved" | "extra";
  slotId: string | null;
  originalDate: string | null;
  startsAt: string | null;
  durationMin: number | null;
  note: string | null;
  /** cancelada com menos de 24h ou falta: aula cobrada, sem reposição (contrato, 6.4) */
  charged?: boolean;
};

export type Occurrence = {
  /** estável: slot+data, ou id da mudança (para extras) */
  key: string;
  studentId: string;
  start: string;
  end: string;
  /** regular = do horário fixo; moved = remarcada; extra = avulsa; cancelled = não vai acontecer */
  kind: "regular" | "moved" | "extra" | "cancelled";
  slotId: string | null;
  /** data original (aaaa-mm-dd) do horário fixo, quando existe */
  originalDate: string | null;
  changeId: string | null;
  note: string | null;
  /** só em canceladas: cobrada (aviso com menos de 24h ou falta) */
  charged?: boolean;
};

/** Período sem aulas fixas (recesso da professora), datas inclusivas. */
export type RecessRange = { startsOn: string; endsOn: string };

const pad = (n: number) => String(n).padStart(2, "0");

const partsFormat = new Intl.DateTimeFormat("en-CA", {
  timeZone: TZ,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
});

function localParts(instant: number) {
  const p = Object.fromEntries(partsFormat.formatToParts(instant).map((x) => [x.type, x.value]));
  return { y: Number(p.year), m: Number(p.month), d: Number(p.day), h: Number(p.hour), mi: Number(p.minute), s: Number(p.second) };
}

/** Diferença (ms) entre a hora de Brasília e o UTC naquele instante. */
function offsetAt(instant: number) {
  const p = localParts(instant);
  return Date.UTC(p.y, p.m - 1, p.d, p.h, p.mi, p.s) - Math.floor(instant / 1000) * 1000;
}

/** "2026-11-25" + "18:00" (Brasília) -> instante em ms. */
export function zonedInstant(date: string, time: string): number {
  const [y, m, d] = date.split("-").map(Number);
  const [h, mi] = time.split(":").map(Number);
  const guess = Date.UTC(y, m - 1, d, h, mi);
  return guess - offsetAt(guess - offsetAt(guess));
}

/** Data de calendário (Brasília) de um instante. */
export function localDate(instant: number | string | Date): string {
  const p = localParts(new Date(instant).getTime());
  return `${p.y}-${pad(p.m)}-${pad(p.d)}`;
}

/** "HH:MM" (Brasília) de um instante. */
export function localTime(instant: number | string | Date): string {
  const p = localParts(new Date(instant).getTime());
  return `${pad(p.h)}:${pad(p.mi)}`;
}

export function addDays(date: string, days: number): string {
  const [y, m, d] = date.split("-").map(Number);
  const next = new Date(Date.UTC(y, m - 1, d + days));
  return `${next.getUTCFullYear()}-${pad(next.getUTCMonth() + 1)}-${pad(next.getUTCDate())}`;
}

export const weekdayOf = (date: string) => new Date(`${date}T12:00:00Z`).getUTCDay();
const daysBetween = (a: string, b: string) => Math.round((Date.parse(`${a}T00:00:00Z`) - Date.parse(`${b}T00:00:00Z`)) / 86_400_000);
const weekStart = (date: string) => addDays(date, -weekdayOf(date));

/** O horário fixo vale nesta data? (dia da semana certo e semana certa na frequência.) */
function slotRunsOn(slot: LessonSlot, date: string): boolean {
  if (!slot.active || weekdayOf(date) !== slot.weekday) return false;
  const weeks = daysBetween(weekStart(date), weekStart(slot.anchorDate)) / 7;
  return weeks >= 0 && weeks % slot.everyWeeks === 0;
}

const iso = (ms: number) => new Date(ms).toISOString();

/**
 * Aulas entre duas datas de calendário (inclusive), já com as exceções aplicadas:
 * canceladas aparecem como `cancelled`, remarcadas na nova data como `moved`, extras como `extra`.
 * Aulas FIXAS que caem num recesso não aparecem (remarcadas e extras continuam valendo).
 */
export function occurrencesBetween(slots: LessonSlot[], changes: LessonChange[], fromDate: string, toDate: string, recess: RecessRange[] = []): Occurrence[] {
  const out: Occurrence[] = [];
  const slotById = new Map(slots.map((s) => [s.id, s]));
  const changeFor = new Map(changes.filter((c) => c.slotId && c.originalDate).map((c) => [`${c.slotId}|${c.originalDate}`, c]));
  const from = zonedInstant(fromDate, "00:00");
  const to = zonedInstant(addDays(toDate, 1), "00:00");

  for (const slot of slots) {
    for (let date = fromDate; date <= toDate; date = addDays(date, 1)) {
      if (!slotRunsOn(slot, date)) continue;
      if (recess.some((r) => date >= r.startsOn && date <= r.endsOn)) continue;
      const change = changeFor.get(`${slot.id}|${date}`);
      if (change?.kind === "moved") continue; // aparece na data nova, abaixo
      const start = zonedInstant(date, slot.startTime);
      out.push({
        key: `${slot.id}|${date}`,
        studentId: slot.studentId,
        start: iso(start),
        end: iso(start + slot.durationMin * 60_000),
        kind: change?.kind === "cancelled" ? "cancelled" : "regular",
        slotId: slot.id,
        originalDate: date,
        changeId: change?.id ?? null,
        note: change?.note ?? null,
        charged: change?.kind === "cancelled" ? Boolean(change.charged) : undefined,
      });
    }
  }

  for (const change of changes) {
    if (change.kind === "cancelled" || !change.startsAt) continue;
    const slot = change.slotId ? slotById.get(change.slotId) : undefined;
    const start = new Date(change.startsAt).getTime();
    out.push({
      key: change.kind === "extra" ? `extra|${change.id}` : `${change.slotId}|${change.originalDate}|moved`,
      studentId: change.studentId,
      start: iso(start),
      end: iso(start + (change.durationMin ?? slot?.durationMin ?? 60) * 60_000),
      kind: change.kind === "extra" ? "extra" : "moved",
      slotId: change.slotId,
      originalDate: change.originalDate,
      changeId: change.id,
      note: change.note,
    });
  }

  return out.filter((o) => new Date(o.start).getTime() >= from && new Date(o.start).getTime() < to).sort((a, b) => a.start.localeCompare(b.start));
}

/** Próxima aula que ainda vai acontecer ou está acontecendo agora (ignora canceladas). */
export const nextOccurrence = (occurrences: Occurrence[], now = Date.now()) =>
  occurrences.find((o) => o.kind !== "cancelled" && new Date(o.end).getTime() > now);

/** Janela padrão para olhar à frente: hoje até daqui a `days` dias (Brasília). */
export function windowFrom(now = Date.now(), days = 60): [string, string] {
  const today = localDate(now);
  return [today, addDays(today, days)];
}

/* ----------------------------------------------------------------------------------------- */
/* Texto                                                                                     */
/* ----------------------------------------------------------------------------------------- */

export const weekdayNames = ["Domingo", "Segunda-feira", "Terça-feira", "Quarta-feira", "Quinta-feira", "Sexta-feira", "Sábado"] as const;
const monthNames = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"] as const;

/** "18h" ou "18h30" */
export function hourLabel(time: string): string {
  const [h, m] = time.split(":").map(Number);
  return m ? `${h}h${pad(m)}` : `${h}h`;
}

/** "Quarta-feira, 25 de novembro" */
export function dayLabel(date: string): string {
  const [, m, d] = date.split("-").map(Number);
  return `${weekdayNames[weekdayOf(date)]}, ${d} de ${monthNames[m - 1]}`;
}

/** Quando é, em palavras: Hoje / Amanhã / dia da semana, mais a hora. */
export function whenLabel(startIso: string, now = Date.now()): { day: string; time: string; relative: "hoje" | "amanha" | null } {
  const date = localDate(startIso);
  const today = localDate(now);
  const relative = date === today ? "hoje" : date === addDays(today, 1) ? "amanha" : null;
  return { day: dayLabel(date), time: hourLabel(localTime(startIso)), relative };
}

/** O horário já começou e ainda não terminou? */
export const isHappeningNow = (o: Pick<Occurrence, "start" | "end">, now = Date.now()) =>
  new Date(o.start).getTime() <= now && new Date(o.end).getTime() > now;

export const everyWeeksLabel = (n: number) => (n === 1 ? "toda semana" : n === 2 ? "a cada 2 semanas" : `a cada ${n} semanas`);

/** "Quartas · 18h às 19h · toda semana" */
export function slotSummary(slot: Pick<LessonSlot, "weekday" | "startTime" | "durationMin" | "everyWeeks">): string {
  const [h, m] = slot.startTime.split(":").map(Number);
  const endMin = h * 60 + m + slot.durationMin;
  const end = `${pad(Math.floor(endMin / 60) % 24)}:${pad(endMin % 60)}`;
  const day = weekdayNames[slot.weekday].replace("-feira", "");
  return `${day}s · ${hourLabel(slot.startTime)} às ${hourLabel(end)} · ${everyWeeksLabel(slot.everyWeeks)}`;
}

/* ----------------------------------------------------------------------------------------- */
/* Link do Google Meet                                                                       */
/* ----------------------------------------------------------------------------------------- */

const MEET_CODE = /^\/[a-z0-9]{3}-[a-z0-9]{4}-[a-z0-9]{3}\/?$/i;
export const meetLinkError = 'Cole o link completo da reunião, no formato meet.google.com/abc-defg-hij.';

/**
 * Aceita "meet.google.com/abc-defg-hij" ou o link completo. Devolve o endereço https, `null`
 * se estiver vazio ou "invalid". É a mesma regra no navegador (validação ao digitar) e no servidor.
 */
export function normalizeMeet(raw: string): string | null | "invalid" {
  const value = raw.trim();
  if (!value) return null;
  if (!/^(https?:\/\/)?meet\.google\.com\//i.test(value)) return "invalid";
  try {
    const url = new URL(/^https?:\/\//i.test(value) ? value : `https://${value}`);
    if (url.hostname.toLowerCase() !== 'meet.google.com' || url.username || url.password || url.port || !MEET_CODE.test(url.pathname)) return "invalid";
    return `https://meet.google.com${url.pathname.replace(/\/$/, '').toLowerCase()}`;
  } catch {
    return "invalid";
  }
}
