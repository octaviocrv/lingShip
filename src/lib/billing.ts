/**
 * Mensalidades das aulas particulares: contas puras (sem banco, sem React), para a tela da
 * professora, a área de métricas e os testes usarem a mesma regra.
 *
 * Datas de calendário são "aaaa-mm-dd"; mês de referência é "aaaa-mm".
 */
import { contractPolicy } from "@/config/contract-policy";
import { addDays, localDate, occurrencesBetween, type LessonChange, type LessonSlot } from "./lessons";

export type PlanPeriod = "monthly" | "quarterly" | "semiannual" | "annual";

export const planPeriodLabel: Record<PlanPeriod, string> = {
  monthly: "Mensal",
  quarterly: "Trimestral",
  semiannual: "Semestral",
  annual: "Anual",
};
export const planPeriodMonths: Record<PlanPeriod, number> = { monthly: 1, quarterly: 3, semiannual: 6, annual: 12 };

export type StudentPlan = {
  studentId: string;
  period: PlanPeriod | null;
  label?: string | null;
  weeklyLessons: number;
  lessonsPerMonth: number;
  monthlyFee: number;
  dueDay: number | null;
  contractStart: string | null;
  contractEnd: string | null;
  feeSince: string | null;
  note: string | null;
};

export type Payment = {
  id: string;
  studentId: string;
  /** "aaaa-mm" */
  month: string;
  amountDue: number;
  amountPaid: number | null;
  paidOn: string | null;
  note: string | null;
};

export type Recess = { id: string; startsOn: string; endsOn: string; label: string };

const pad = (n: number) => String(n).padStart(2, "0");
const round2 = (n: number) => Math.round(n * 100) / 100;

/** Valor de cada aula no plano (mensalidade ÷ aulas do mês). */
export const lessonPrice = (plan: Pick<StudentPlan, "monthlyFee" | "lessonsPerMonth">) =>
  plan.lessonsPerMonth > 0 ? round2(plan.monthlyFee / plan.lessonsPerMonth) : 0;

/** Sugestão de aulas no mês a partir das aulas por semana (4 semanas, como no caderno). */
export const suggestedLessonsPerMonth = (weekly: number) => weekly * 4;

/* ----------------------------------------------------------------------------------------- */
/* Meses e vencimento                                                                        */
/* ----------------------------------------------------------------------------------------- */

export const monthOf = (date: string) => date.slice(0, 7);
export const currentMonth = (now = Date.now()) => monthOf(localDate(now));
export const monthStart = (month: string) => `${month}-01`;

export function shiftMonth(month: string, delta: number): string {
  const [y, m] = month.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + delta, 1));
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}`;
}

export const monthEnd = (month: string) => addDays(monthStart(shiftMonth(month, 1)), -1);

export const isMonth = (value: unknown): value is string => typeof value === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(value);

const MONTHS = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
/** "2026-11" -> "novembro de 2026" */
export const monthName = (month: string) => {
  const [y, m] = month.split("-").map(Number);
  return `${MONTHS[m - 1]} de ${y}`;
};

export const dueDate = (month: string, dueDay: number = contractPolicy.dueDay) => `${month}-${pad(Math.min(28, Math.max(1, dueDay)))}`;

export type PaymentStatus = "paid" | "partial" | "pending" | "overdue" | "none";

export const paymentStatusLabel: Record<PaymentStatus, string> = {
  paid: "Pago",
  partial: "Pago em parte",
  pending: "A conferir",
  overdue: "Atrasado",
  none: "Valor a conferir",
};

/** Situação da mensalidade de um mês, considerando o plano e o que já foi registrado. */
export function paymentStatus(month: string, plan: Pick<StudentPlan, "dueDay"> | null, payment: Payment | null, today: string): PaymentStatus {
  if (payment?.paidOn) return (payment.amountPaid ?? 0) + 0.005 < payment.amountDue ? "partial" : "paid";
  if (!plan && !payment) return "none";
  if (!payment || !plan?.dueDay) return "pending";
  return today > dueDate(month, plan.dueDay) ? "overdue" : "pending";
}

/** Dias de atraso (0 se em dia ou pago). */
export function daysLate(month: string, dueDay: number, today: string): number {
  const due = dueDate(month, dueDay);
  if (today <= due) return 0;
  return Math.round((Date.parse(`${today}T00:00:00Z`) - Date.parse(`${due}T00:00:00Z`)) / 86_400_000);
}

/* ----------------------------------------------------------------------------------------- */
/* Contrato                                                                                  */
/* ----------------------------------------------------------------------------------------- */

/** Fim da vigência sugerido: início + duração do plano (ex.: 06/01/2026 anual -> 06/01/2027). */
export function contractEndFor(start: string, period: PlanPeriod): string {
  const [y, m, d] = start.split("-").map(Number);
  const end = new Date(Date.UTC(y, m - 1 + planPeriodMonths[period], d));
  return `${end.getUTCFullYear()}-${pad(end.getUTCMonth() + 1)}-${pad(end.getUTCDate())}`;
}

/** Último dia para avisar que não vai renovar (aviso prévio de 30 dias, cláusula 7.1). */
export const renewalNoticeBy = (contractEnd: string) => addDays(contractEnd, -contractPolicy.noticeDays);

export type ContractAlert = { kind: "expired" | "notice" | "ending"; date: string };

/** Avisos de vigência: vencido, prazo de aviso chegando (30 dias) ou fim próximo (60 dias). */
export function contractAlert(plan: Pick<StudentPlan, "contractEnd">, today: string): ContractAlert | null {
  if (!plan.contractEnd) return null;
  if (plan.contractEnd < today) return { kind: "expired", date: plan.contractEnd };
  const notice = renewalNoticeBy(plan.contractEnd);
  if (notice <= addDays(today, 30)) return { kind: "notice", date: notice };
  if (plan.contractEnd <= addDays(today, 60)) return { kind: "ending", date: plan.contractEnd };
  return null;
}

/** Multa de rescisão antecipada (cláusula 7.3): 15% dos meses restantes do plano. */
export function earlyTerminationFee(plan: Pick<StudentPlan, "monthlyFee" | "contractEnd">, today: string): { months: number; fee: number } {
  if (!plan.contractEnd || plan.contractEnd <= today) return { months: 0, fee: 0 };
  const [ty, tm] = today.split("-").map(Number);
  const [ey, em, ed] = plan.contractEnd.split("-").map(Number);
  const td = Number(today.slice(8, 10));
  // mês começado conta como mês restante
  const months = Math.max(0, (ey - ty) * 12 + (em - tm) + (ed > td ? 1 : 0));
  return { months, fee: round2(months * plan.monthlyFee * contractPolicy.earlyTerminationRate) };
}

/* ----------------------------------------------------------------------------------------- */
/* Agenda x dinheiro                                                                         */
/* ----------------------------------------------------------------------------------------- */

export const inRecess = (date: string, recess: Pick<Recess, "startsOn" | "endsOn">[]) =>
  recess.some((r) => date >= r.startsOn && date <= r.endsOn);

/** Aulas do aluno num intervalo, separadas pelo que aconteceu (ou vai acontecer). */
export type LessonTally = {
  /** aulas previstas na agenda (fixas que não caem em recesso + remarcadas + extras) */
  scheduled: number;
  /** das previstas, as que já terminaram */
  given: number;
  /** canceladas com aviso: têm direito a reposição */
  cancelled: number;
  /** canceladas com menos de 24h ou falta: cobradas, sem reposição */
  charged: number;
  /** aulas fixas que caem no recesso: precisam ser reorganizadas */
  inRecess: number;
};

export function tallyLessons(
  slots: LessonSlot[],
  changes: LessonChange[],
  recess: Pick<Recess, "startsOn" | "endsOn">[],
  from: string,
  to: string,
  now = Date.now(),
): LessonTally {
  const t: LessonTally = { scheduled: 0, given: 0, cancelled: 0, charged: 0, inRecess: 0 };
  for (const o of occurrencesBetween(slots, changes, from, to)) {
    if (o.kind === "regular" && inRecess(localDate(o.start), recess)) {
      t.inRecess++;
      continue;
    }
    if (o.kind === "cancelled") {
      if (o.charged) t.charged++;
      else t.cancelled++;
      continue;
    }
    t.scheduled++;
    if (new Date(o.end).getTime() <= now) t.given++;
  }
  return t;
}

/**
 * Primeira mensalidade proporcional (cláusula 4.2): aulas da agenda entre o início e o dia
 * anterior ao próximo vencimento, vezes o valor da aula.
 */
export function proRata(
  plan: Pick<StudentPlan, "monthlyFee" | "lessonsPerMonth" | "dueDay">,
  slots: LessonSlot[],
  start: string,
): { lessons: number; amount: number; until: string } {
  const month = monthOf(start);
  const thisDue = dueDate(month, plan.dueDay ?? undefined);
  const nextDue = start < thisDue ? thisDue : dueDate(shiftMonth(month, 1), plan.dueDay ?? undefined);
  const until = addDays(nextDue, -1);
  const lessons = occurrencesBetween(slots, [], start, until).filter((o) => o.kind === "regular").length;
  return { lessons, amount: round2(lessons * lessonPrice(plan)), until };
}

/* ----------------------------------------------------------------------------------------- */
/* Simulador de padronização de preços (área de métricas; trabalha sobre faixas, sem nomes)   */
/* ----------------------------------------------------------------------------------------- */

export type PriceBand = { weeklyLessons: number; lessonPrice: number; students: number; lessonsPerMonth: number; monthlyFee: number };

export type PricingScenario = {
  /** valor-alvo por aula para quem faz 1x por semana */
  target1x: number;
  /** valor-alvo por aula para quem faz 2x ou mais por semana */
  target2x: number;
  /** teto de aumento por etapa (0.25 = no máximo +25% de uma vez); 0 = sem teto */
  maxIncrease: number;
  /** nunca baixar o preço de quem já paga acima do alvo */
  keepHigher: boolean;
};

export type SimulatedBand = PriceBand & { newPrice: number; newMonthly: number; increase: number; reachesTarget: boolean; stepsToTarget: number };

export function simulatePricing(bands: PriceBand[], s: PricingScenario) {
  const rows: SimulatedBand[] = bands.map((b) => {
    const target = b.weeklyLessons >= 2 ? s.target2x : s.target1x;
    let goal = s.keepHigher ? Math.max(target, b.lessonPrice) : target;
    goal = round2(goal);
    const capped = s.maxIncrease > 0 ? Math.min(goal, round2(b.lessonPrice * (1 + s.maxIncrease))) : goal;
    const newPrice = goal < b.lessonPrice ? goal : capped;
    const perStudentLessons = b.students ? b.lessonsPerMonth / b.students : 0;
    let steps = 0;
    if (s.maxIncrease > 0 && goal > b.lessonPrice) {
      let p = b.lessonPrice;
      while (p + 0.005 < goal && steps < 20) {
        p = Math.min(goal, p * (1 + s.maxIncrease));
        steps++;
      }
    } else if (goal !== b.lessonPrice) steps = 1;
    return {
      ...b,
      newPrice,
      newMonthly: round2(newPrice * perStudentLessons),
      increase: b.lessonPrice ? round2(newPrice / b.lessonPrice - 1) : 0,
      reachesTarget: Math.abs(newPrice - goal) < 0.01,
      stepsToTarget: steps,
    };
  });
  const before = round2(bands.reduce((sum, b) => sum + b.monthlyFee, 0));
  const after = round2(rows.reduce((sum, r) => sum + r.newPrice * r.lessonsPerMonth, 0));
  const lessons = bands.reduce((sum, b) => sum + b.lessonsPerMonth, 0);
  return {
    rows,
    before,
    after,
    delta: round2(after - before),
    deltaRate: before ? round2(after / before - 1) : 0,
    avgBefore: lessons ? round2(before / lessons) : 0,
    avgAfter: lessons ? round2(after / lessons) : 0,
  };
}
