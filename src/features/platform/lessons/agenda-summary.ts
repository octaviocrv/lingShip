import { addDays, hourLabel, localDate, localTime, weekdayNames, weekdayOf } from "@/lib/lessons";
import type { AgendaItem } from "@/server/repositories/lessons";

/** Estado de uma aula em relação ao horário atual (America/Sao_Paulo, via `lib/lessons`). */
export type LessonState =
  | { kind: "cancelled" }
  | { kind: "ended" }
  | { kind: "live"; minutesLeft: number }
  | { kind: "soon"; minutesToStart: number }
  | { kind: "upcoming" };

/** "Começa em X min" aparece quando faltam até 60 minutos. */
export const SOON_WINDOW_MIN = 60;

const minutesFrom = (iso: string, now: number) => Math.max(1, Math.ceil((new Date(iso).getTime() - now) / 60_000));

export function lessonState(item: Pick<AgendaItem, "start" | "end" | "kind">, now: number): LessonState {
  if (item.kind === "cancelled") return { kind: "cancelled" };
  const start = new Date(item.start).getTime();
  const end = new Date(item.end).getTime();
  if (end <= now) return { kind: "ended" };
  if (start <= now) return { kind: "live", minutesLeft: minutesFrom(item.end, now) };
  const minutesToStart = minutesFrom(item.start, now);
  return minutesToStart <= SOON_WINDOW_MIN ? { kind: "soon", minutesToStart } : { kind: "upcoming" };
}

export type AgendaDay = { date: string; items: AgendaItem[] };

export type AgendaSummary = {
  /** hoje e amanhã (Brasília), cada um com suas aulas em ordem de horário */
  today: AgendaDay;
  tomorrow: AgendaDay;
  /** aulas que vão acontecer (não canceladas) */
  todayCount: number;
  tomorrowCount: number;
  /** próxima aula de hoje que ainda não começou */
  nextToday: AgendaItem | null;
  /** primeira aula de amanhã */
  firstTomorrow: AgendaItem | null;
  /** aulas de hoje e amanhã, sem link e que ainda não terminaram, em ordem de horário */
  pendingLinks: AgendaItem[];
  /** total de aulas (não canceladas) em hoje + amanhã */
  totalCount: number;
};

/** Deriva os números da faixa e do painel "Precisa da sua atenção" da lista de aulas. */
export function summarizeAgenda(items: AgendaItem[], now: number): AgendaSummary {
  const todayDate = localDate(now);
  const tomorrowDate = addDays(todayDate, 1);
  const sorted = [...items].sort((a, b) => a.start.localeCompare(b.start));
  const of = (date: string) => sorted.filter((i) => localDate(i.start) === date);
  const today = { date: todayDate, items: of(todayDate) };
  const tomorrow = { date: tomorrowDate, items: of(tomorrowDate) };
  const active = (list: AgendaItem[]) => list.filter((i) => i.kind !== "cancelled");
  const todayActive = active(today.items);
  const tomorrowActive = active(tomorrow.items);
  return {
    today,
    tomorrow,
    todayCount: todayActive.length,
    tomorrowCount: tomorrowActive.length,
    nextToday: todayActive.find((i) => new Date(i.start).getTime() > now) ?? null,
    firstTomorrow: tomorrowActive[0] ?? null,
    pendingLinks: [...todayActive, ...tomorrowActive].filter((i) => !i.joinHref && new Date(i.end).getTime() > now),
    totalCount: todayActive.length + tomorrowActive.length,
  };
}

/** "Izabelle Souza" -> "Izabelle" */
export const firstName = (name: string) => name.trim().split(/\s+/)[0] ?? name;

/** "10h" / "10h30" a partir do instante ISO. */
export const startHour = (iso: string) => hourLabel(localTime(iso));

const WEEKDAY_SHORT = ["DOM", "SEG", "TER", "QUA", "QUI", "SEX", "SÁB"] as const;
const MONTH_SHORT = ["JAN", "FEV", "MAR", "ABR", "MAI", "JUN", "JUL", "AGO", "SET", "OUT", "NOV", "DEZ"] as const;
const MONTH_LONG = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"] as const;

/** "QUA, 9 DEZ" */
export function shortDay(date: string) {
  const [, m, d] = date.split("-").map(Number);
  return `${WEEKDAY_SHORT[weekdayOf(date)]}, ${d} ${MONTH_SHORT[m - 1]}`;
}

/** "Quarta, 9 de dezembro" */
export function longDay(date: string) {
  const [, m, d] = date.split("-").map(Number);
  return `${weekdayNames[weekdayOf(date)].replace("-feira", "")}, ${d} de ${MONTH_LONG[m - 1]}`;
}
