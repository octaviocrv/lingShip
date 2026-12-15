const brlFormat = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const brlShortFormat = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
  maximumFractionDigits: 0,
});
const intFormat = new Intl.NumberFormat("pt-BR");

/** R$ 1.234,56 */
export const brl = (value: number) => brlFormat.format(value);
/** R$ 1.235 (sem centavos, para números grandes de painel) */
export const brlShort = (value: number) => brlShortFormat.format(value);
/** 1.234 */
export const int = (value: number) => intFormat.format(value);
/** +12,4% / -3,1% */
export const pct = (value: number) => `${value > 0 ? "+" : ""}${value.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`;

const dateTimeFormat = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short", timeZone: "America/Sao_Paulo" });
/** Instante ISO -> "23/11/2026 11:05" (horário de Brasília). */
export const dateTimeBR = (iso: string | null | undefined) => (iso ? dateTimeFormat.format(new Date(iso)) : "Nunca");

/** "hoje", "ontem", "há 3 dias". Aceita data (aaaa-mm-dd) ou instante ISO. */
export function ago(iso: string | null | undefined, now = Date.now()): string {
  if (!iso) return "Nunca";
  const days = Math.floor((now - new Date(iso.length === 10 ? `${iso}T12:00:00` : iso).getTime()) / 86_400_000);
  if (days <= 0) return "hoje";
  if (days === 1) return "ontem";
  if (days < 30) return `há ${days} dias`;
  const months = Math.floor(days / 30);
  return months === 1 ? "há 1 mês" : `há ${months} meses`;
}

/** "hoje", "ontem", "há 3 dias", "há 1 semana", "há 2 semanas", "há 1 mês". */
export function agoWeeks(iso: string | null | undefined, now = Date.now()): string {
  if (!iso) return "Nunca";
  const days = Math.floor((now - new Date(iso.length === 10 ? `${iso}T12:00:00` : iso).getTime()) / 86_400_000);
  if (days >= 7 && days < 30) {
    const weeks = Math.floor(days / 7);
    return weeks === 1 ? "há 1 semana" : `há ${weeks} semanas`;
  }
  return ago(iso, now);
}

const MONTHS = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
/** "2026-11" -> "nov/26" */
export const monthLabel = (ym: string) => {
  const [y, m] = ym.split("-");
  return `${MONTHS[Number(m) - 1] ?? m}/${y?.slice(2)}`;
};

/** "2026-11-14" -> "14/11/2026" (sem converter fuso: a data é a do calendário). */
export const dateBR = (iso: string | null | undefined) => {
  if (!iso) return "Sem data";
  const [y, m, d] = iso.slice(0, 10).split("-");
  return y && m && d ? `${d}/${m}/${y}` : "Sem data";
};

/** "Ana Souza Lima" -> "AS" (iniciais do avatar). */
export const initialsOf = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");

const dayTimeFormat = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" });
/** Instante ISO -> "25 de nov., 14:30" (horário de Brasília). */
export const dayTimeBR = (iso: string) => dayTimeFormat.format(new Date(iso));

const weekdayTimeFormat = new Intl.DateTimeFormat("pt-BR", { weekday: "short", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" });
/** Instante ISO -> "qua., 25/11, 14:30" (horário de Brasília). */
export const weekdayTimeBR = (iso: string) => weekdayTimeFormat.format(new Date(iso));

const TZ = "America/Sao_Paulo";
const weekdayDayFormat = new Intl.DateTimeFormat("pt-BR", { weekday: "short", day: "2-digit", month: "2-digit", timeZone: TZ });
const timeOnlyFormat = new Intl.DateTimeFormat("pt-BR", { hour: "2-digit", minute: "2-digit", timeZone: TZ });
const tileFormat = new Intl.DateTimeFormat("pt-BR", { weekday: "short", day: "2-digit", month: "short", timeZone: TZ });
/** "seg., 21/12" */
export const weekdayDayBR = (iso: string) => weekdayDayFormat.format(new Date(iso));
/** "16:00" */
export const timeBR = (iso: string) => timeOnlyFormat.format(new Date(iso));
/** partes para o calendário em miniatura: { weekday: "SEG", day: "21", month: "DEZ" } */
export function dateTileBR(iso: string) {
  const parts = Object.fromEntries(tileFormat.formatToParts(new Date(iso)).map((p) => [p.type, p.value]));
  const clean = (v: string) => v.replace(".", "").toUpperCase();
  return { weekday: clean(parts.weekday ?? ""), day: parts.day ?? "", month: clean(parts.month ?? "") };
}
