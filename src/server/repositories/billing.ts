import "server-only";
import { backendMode } from "@/config/env";
import {
  contractAlert,
  daysLate,
  lessonPrice,
  monthEnd,
  monthStart,
  paymentStatus,
  shiftMonth,
  tallyLessons,
  type ContractAlert,
  type LessonTally,
  type Payment,
  type PaymentStatus,
  type PlanPeriod,
  type Recess,
  type StudentPlan,
} from "@/lib/billing";
import { localDate, occurrencesBetween, type LessonChange, type LessonSlot } from "@/lib/lessons";
import { createClient } from "../supabase/server";

/**
 * Planos, mensalidades e recessos (área ADMINISTRATIVA). Lê com o RLS do admin: professora e
 * aluno não enxergam valores. Os indicadores agregados vêm de admin_finance() (ver admin.ts).
 */

type PlanRow = {
  student_id: string;
  period: PlanPeriod;
  weekly_lessons: number;
  lessons_per_month: number;
  monthly_fee: string | number;
  due_day: number;
  contract_start: string | null;
  contract_end: string | null;
  fee_since: string | null;
  note: string | null;
};
type PaymentRow = {
  id: string;
  student_id: string;
  ref_month: string;
  amount_due: string | number;
  amount_paid: string | number | null;
  paid_on: string | null;
  note: string | null;
};

const PLAN_COLUMNS = "student_id, period, weekly_lessons, lessons_per_month, monthly_fee, due_day, contract_start, contract_end, fee_since, note";
const PAYMENT_COLUMNS = "id, student_id, ref_month, amount_due, amount_paid, paid_on, note";
const SLOT_COLUMNS = "id, student_id, weekday, start_time, duration_min, every_weeks, anchor_date, active";
const CHANGE_COLUMNS = "id, student_id, kind, slot_id, original_date, starts_at, duration_min, note, charged";

const toPlan = (r: PlanRow): StudentPlan => ({
  studentId: r.student_id,
  period: r.period,
  weeklyLessons: r.weekly_lessons,
  lessonsPerMonth: r.lessons_per_month,
  monthlyFee: Number(r.monthly_fee),
  dueDay: r.due_day,
  contractStart: r.contract_start,
  contractEnd: r.contract_end,
  feeSince: r.fee_since,
  note: r.note,
});
const toPayment = (r: PaymentRow): Payment => ({
  id: r.id,
  studentId: r.student_id,
  month: r.ref_month.slice(0, 7),
  amountDue: Number(r.amount_due),
  amountPaid: r.amount_paid === null ? null : Number(r.amount_paid),
  paidOn: r.paid_on,
  note: r.note,
});
/* eslint-disable @typescript-eslint/no-explicit-any */
const toSlot = (r: any): LessonSlot => ({
  id: r.id,
  studentId: r.student_id,
  weekday: r.weekday,
  startTime: String(r.start_time).slice(0, 5),
  durationMin: r.duration_min,
  everyWeeks: r.every_weeks,
  anchorDate: r.anchor_date,
  active: r.active,
});
const toChange = (r: any): LessonChange => ({
  id: r.id,
  studentId: r.student_id,
  kind: r.kind,
  slotId: r.slot_id,
  originalDate: r.original_date,
  startsAt: r.starts_at,
  durationMin: r.duration_min,
  note: r.note,
  charged: Boolean(r.charged),
});
const toRecess = (r: any): Recess => ({ id: r.id, startsOn: r.starts_on, endsOn: r.ends_on, label: r.label });
/* eslint-enable @typescript-eslint/no-explicit-any */

export type BillingRow = {
  studentId: string;
  name: string;
  status: "active" | "paused" | "ended";
  plan: StudentPlan | null;
  payment: Payment | null;
  paymentStatus: PaymentStatus;
  daysLate: number;
  /** valor do mês: o registrado no pagamento, senão o do plano */
  amountDue: number;
  lessonPrice: number | null;
  tally: LessonTally;
  /** horas por semana dos horários fixos ativos */
  weeklyHours: number;
  contract: ContractAlert | null;
};

export type RecessImpact = Recess & { lessons: number; students: { studentId: string; name: string; lessons: number }[] };

export type BillingOverview = {
  month: string;
  today: string;
  rows: BillingRow[];
  summary: {
    expected: number;
    received: number;
    open: number;
    overdue: number;
    paid: number;
    withoutPlan: number;
    weeklyHours: number;
    lessonsGiven: number;
    lessonsScheduled: number;
    avgLessonPrice: number;
  };
  /** meses anteriores registrados e ainda não pagos */
  olderOpen: { studentId: string; name: string; month: string; amountDue: number }[];
  recess: RecessImpact[];
};

const emptyTally: LessonTally = { scheduled: 0, given: 0, cancelled: 0, charged: 0, inRecess: 0 };

export async function getBilling(month: string): Promise<BillingOverview> {
  const today = localDate(Date.now());
  const empty: BillingOverview = {
    month,
    today,
    rows: [],
    summary: { expected: 0, received: 0, open: 0, overdue: 0, paid: 0, withoutPlan: 0, weeklyHours: 0, lessonsGiven: 0, lessonsScheduled: 0, avgLessonPrice: 0 },
    olderOpen: [],
    recess: [],
  };
  if (backendMode !== "supabase") return empty;

  const supabase = await createClient();
  const [students, plans, payments, older, slots, changes, recess] = await Promise.all([
    supabase.from("students").select("id, full_name, status").order("full_name"),
    supabase.from("student_plans").select(PLAN_COLUMNS),
    supabase.from("payments").select(PAYMENT_COLUMNS).eq("ref_month", monthStart(month)),
    supabase.from("payments").select(PAYMENT_COLUMNS).lt("ref_month", monthStart(month)).is("paid_on", null).gte("ref_month", monthStart(shiftMonth(month, -12))),
    supabase.from("lesson_slots").select(SLOT_COLUMNS),
    supabase.from("lesson_changes").select(CHANGE_COLUMNS),
    supabase.from("recess_periods").select("id, starts_on, ends_on, label").order("starts_on"),
  ]);
  if (students.error) throw new Error("Falha ao carregar alunos");

  const planOf = new Map(((plans.data ?? []) as PlanRow[]).map((r) => [r.student_id, toPlan(r)]));
  const paymentOf = new Map(((payments.data ?? []) as PaymentRow[]).map((r) => [r.student_id, toPayment(r)]));
  const slotList = (slots.data ?? []).map(toSlot);
  const changeList = (changes.data ?? []).map(toChange);
  const recessList = (recess.data ?? []).map(toRecess);
  const names = new Map((students.data ?? []).map((s) => [s.id as string, s.full_name as string]));

  const rows: BillingRow[] = [];
  for (const s of students.data ?? []) {
    const plan = planOf.get(s.id) ?? null;
    const payment = paymentOf.get(s.id) ?? null;
    // pausados/encerrados só entram se houver algo registrado no mês
    if (s.status !== "active" && !payment) continue;
    const mySlots = slotList.filter((x) => x.studentId === s.id);
    const myChanges = changeList.filter((x) => x.studentId === s.id);
    const tally = mySlots.length || myChanges.length ? tallyLessons(mySlots, myChanges, recessList, monthStart(month), monthEnd(month)) : emptyTally;
    const status = paymentStatus(month, plan, payment, today);
    rows.push({
      studentId: s.id,
      name: s.full_name,
      status: s.status,
      plan,
      payment,
      paymentStatus: status,
      daysLate: status === "overdue" && plan ? daysLate(month, plan.dueDay, today) : 0,
      amountDue: payment?.amountDue ?? plan?.monthlyFee ?? 0,
      lessonPrice: plan ? lessonPrice(plan) : null,
      tally,
      weeklyHours: Math.round((mySlots.filter((x) => x.active).reduce((h, x) => h + x.durationMin / x.everyWeeks, 0) / 60) * 10) / 10,
      contract: plan ? contractAlert(plan, today) : null,
    });
  }

  const billable = rows.filter((r) => r.plan || r.payment);
  const sum = (xs: number[]) => Math.round(xs.reduce((a, b) => a + b, 0) * 100) / 100;
  const expected = sum(billable.map((r) => r.amountDue));
  const received = sum(billable.map((r) => r.payment?.amountPaid ?? 0));
  const planned = rows.filter((r) => r.plan);
  const lessonsPlanned = planned.reduce((n, r) => n + (r.plan?.lessonsPerMonth ?? 0), 0);

  // impacto dos recessos que ainda não terminaram: aulas fixas a reorganizar, por aluno
  const activeIds = new Set(rows.filter((r) => r.status === "active").map((r) => r.studentId));
  const activeSlots = slotList.filter((x) => activeIds.has(x.studentId));
  const recessImpact: RecessImpact[] = recessList
    .filter((r) => r.endsOn >= today)
    .map((r) => {
      const occ = occurrencesBetween(activeSlots, [], r.startsOn, r.endsOn).filter((o) => o.kind === "regular");
      const byStudent = new Map<string, number>();
      for (const o of occ) byStudent.set(o.studentId, (byStudent.get(o.studentId) ?? 0) + 1);
      return {
        ...r,
        lessons: occ.length,
        students: [...byStudent].map(([studentId, lessons]) => ({ studentId, name: names.get(studentId) ?? "Aluno", lessons })).sort((a, b) => a.name.localeCompare(b.name, "pt-BR")),
      };
    });

  return {
    month,
    today,
    rows,
    summary: {
      expected,
      received,
      open: sum(billable.filter((r) => r.paymentStatus === "pending" || r.paymentStatus === "overdue").map((r) => r.amountDue)),
      overdue: billable.filter((r) => r.paymentStatus === "overdue").length,
      paid: billable.filter((r) => r.paymentStatus === "paid" || r.paymentStatus === "partial").length,
      withoutPlan: rows.filter((r) => r.status === "active" && !r.plan).length,
      weeklyHours: Math.round(rows.filter((r) => r.status === "active").reduce((h, r) => h + r.weeklyHours, 0) * 10) / 10,
      lessonsGiven: rows.reduce((n, r) => n + r.tally.given + r.tally.charged, 0),
      lessonsScheduled: rows.reduce((n, r) => n + r.tally.scheduled + r.tally.charged, 0),
      avgLessonPrice: lessonsPlanned ? Math.round((sum(planned.map((r) => r.plan?.monthlyFee ?? 0)) / lessonsPlanned) * 100) / 100 : 0,
    },
    olderOpen: ((older.data ?? []) as PaymentRow[])
      .map(toPayment)
      .map((p) => ({ studentId: p.studentId, name: names.get(p.studentId) ?? "Aluno", month: p.month, amountDue: p.amountDue }))
      .sort((a, b) => a.month.localeCompare(b.month)),
    recess: recessImpact,
  };
}

/** Plano e histórico de pagamentos de um aluno (aba "Plano" da ficha). */
export type StudentBilling = {
  plan: StudentPlan | null;
  payments: Payment[];
  slots: LessonSlot[];
  today: string;
};

export async function getStudentBilling(studentId: string): Promise<StudentBilling> {
  const today = localDate(Date.now());
  if (backendMode !== "supabase") return { plan: null, payments: [], slots: [], today };
  const supabase = await createClient();
  const [plan, payments, slots] = await Promise.all([
    supabase.from("student_plans").select(PLAN_COLUMNS).eq("student_id", studentId).maybeSingle(),
    supabase.from("payments").select(PAYMENT_COLUMNS).eq("student_id", studentId).order("ref_month", { ascending: false }).limit(24),
    supabase.from("lesson_slots").select(SLOT_COLUMNS).eq("student_id", studentId),
  ]);
  return {
    plan: plan.data ? toPlan(plan.data as PlanRow) : null,
    payments: ((payments.data ?? []) as PaymentRow[]).map(toPayment),
    slots: (slots.data ?? []).map(toSlot),
    today,
  };
}
