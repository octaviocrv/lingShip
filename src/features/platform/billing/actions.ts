"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { messages } from "@/config/messages";
import { routes } from "@/config/routes";
import type { ActionState } from "@/domain/types";
import { isMonth, monthStart } from "@/lib/billing";
import { localDate } from "@/lib/lessons";
import { requireAdmin } from "@/server/auth/session";
import { createClient } from "@/server/supabase/server";

/**
 * Planos, mensalidades e recessos. Só o admin grava (requireAdmin + RLS no banco); a professora
 * não lê nem grava valores (decisão do Octávio, 25/11/2026).
 * Valores em reais com até 2 casas; datas de calendário "aaaa-mm-dd".
 */

type Result = NonNullable<ActionState>;
const ok = (message: string): Result => ({ ok: true, message });
const fail = (message: string): Result => ({ ok: false, message });
const DEMO = fail("Modo demonstração: nada é salvo.");
const INVALID = fail("Item inválido. Atualize a página e tente de novo.");

const id = z.uuid();
const money = z.number({ error: "Informe um valor." }).min(0, "O valor não pode ser negativo.").max(100000, "Valor alto demais.").transform((v) => Math.round(v * 100) / 100);
const date = z.iso.date("Informe uma data válida.");
const optionalDate = z.union([date, z.literal(""), z.null()]).optional().transform((v) => v || null);
const optionalNote = (max: number) => z.string().trim().max(max, `Use até ${max} caracteres.`).optional().transform((v) => v || null);

async function admin() {
  const session = await requireAdmin();
  if (session.demo) return null;
  return await createClient();
}

function refresh() {
  revalidatePath(routes.platform.admin.billing, "layout");
  revalidatePath(routes.platform.admin.finance);
  revalidatePath(routes.platform.teacher.home);
}

/* ----------------------------------------------------------------------------------------- */
/* Plano do aluno                                                                            */
/* ----------------------------------------------------------------------------------------- */

const planSchema = z
  .object({
    period: z.enum(["monthly", "quarterly", "semiannual", "annual"]),
    weeklyLessons: z.number().int().min(1, "Pelo menos 1 aula por semana.").max(7),
    lessonsPerMonth: z.number().int().min(1, "Pelo menos 1 aula no mês.").max(40),
    monthlyFee: money,
    dueDay: z.number().int().min(1).max(28, "Use um dia entre 1 e 28."),
    contractStart: optionalDate,
    contractEnd: optionalDate,
    feeSince: optionalDate,
    note: optionalNote(500),
  })
  .refine((p) => !p.contractStart || !p.contractEnd || p.contractEnd > p.contractStart, { message: "O fim da vigência precisa ser depois do início." });

export type PlanInput = z.input<typeof planSchema>;

export async function savePlanAction(studentId: string, input: PlanInput): Promise<Result> {
  const supabase = await admin();
  if (!supabase) return DEMO;
  if (!id.safeParse(studentId).success) return INVALID;
  const parsed = planSchema.safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0].message);
  const p = parsed.data;
  const { error } = await supabase.from("student_plans").upsert({
    student_id: studentId,
    period: p.period,
    weekly_lessons: p.weeklyLessons,
    lessons_per_month: p.lessonsPerMonth,
    monthly_fee: p.monthlyFee,
    due_day: p.dueDay,
    contract_start: p.contractStart,
    contract_end: p.contractEnd,
    fee_since: p.feeSince,
    note: p.note,
  });
  if (error) return fail(messages.error.saveFailed);
  refresh();
  return ok("Plano salvo.");
}

export async function deletePlanAction(studentId: string): Promise<Result> {
  const supabase = await admin();
  if (!supabase) return DEMO;
  if (!id.safeParse(studentId).success) return INVALID;
  const { error } = await supabase.from("student_plans").delete().eq("student_id", studentId);
  if (error) return fail(messages.error.saveFailed);
  refresh();
  return ok("Plano removido. Os pagamentos já registrados continuam no histórico.");
}

/* ----------------------------------------------------------------------------------------- */
/* Mensalidades                                                                              */
/* ----------------------------------------------------------------------------------------- */

const paymentSchema = z
  .object({
    month: z.string().refine(isMonth, "Mês inválido."),
    amountDue: money,
    amountPaid: money.nullable(),
    paidOn: optionalDate,
    note: optionalNote(300),
  })
  .refine((p) => (p.amountPaid === null) === (p.paidOn === null), { message: "Para registrar o pagamento, informe o valor pago e a data." });

export type PaymentInput = z.input<typeof paymentSchema>;

/** Cria ou atualiza a mensalidade do mês (valor devido, valor pago, data, observação). */
export async function savePaymentAction(studentId: string, input: PaymentInput): Promise<Result> {
  const supabase = await admin();
  if (!supabase) return DEMO;
  if (!id.safeParse(studentId).success) return INVALID;
  const parsed = paymentSchema.safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0].message);
  const p = parsed.data;
  const { error } = await supabase.from("payments").upsert(
    // sem `note` no pedido (atalho "Marcar pago"), a observação que já existe é preservada
    { student_id: studentId, ref_month: monthStart(p.month), amount_due: p.amountDue, amount_paid: p.amountPaid, paid_on: p.paidOn, ...(input.note !== undefined ? { note: p.note } : {}) },
    { onConflict: "student_id,ref_month" },
  );
  if (error) return fail(messages.error.saveFailed);
  refresh();
  return ok(p.paidOn ? "Pagamento registrado." : "Mensalidade salva.");
}

/** Atalho do "pauzinho" do caderno: marca o mês como pago hoje, com o valor cheio. */
export async function markPaidAction(studentId: string, month: string, amount: number): Promise<Result> {
  return savePaymentAction(studentId, { month, amountDue: amount, amountPaid: amount, paidOn: localDate(Date.now()) });
}

/** Desfaz o pagamento (volta a "a receber"), mantendo o valor combinado do mês. */
export async function undoPaymentAction(studentId: string, month: string): Promise<Result> {
  const supabase = await admin();
  if (!supabase) return DEMO;
  if (!id.safeParse(studentId).success || !isMonth(month)) return INVALID;
  const { error } = await supabase.from("payments").update({ amount_paid: null, paid_on: null }).eq("student_id", studentId).eq("ref_month", monthStart(month));
  if (error) return fail(messages.error.saveFailed);
  refresh();
  return ok("Pagamento desfeito.");
}

/* ----------------------------------------------------------------------------------------- */
/* Recessos                                                                                  */
/* ----------------------------------------------------------------------------------------- */

const recessSchema = z
  .object({ startsOn: date, endsOn: date, label: z.string().trim().min(1, "Dê um nome ao período.").max(80) })
  .refine((r) => r.endsOn >= r.startsOn, { message: "A data final precisa ser igual ou depois da inicial." })
  .refine((r) => (Date.parse(r.endsOn) - Date.parse(r.startsOn)) / 86_400_000 <= 62, { message: "Use períodos de até 2 meses." });

export async function addRecessAction(input: { startsOn: string; endsOn: string; label: string }): Promise<Result> {
  const supabase = await admin();
  if (!supabase) return DEMO;
  const parsed = recessSchema.safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0].message);
  const { error } = await supabase.from("recess_periods").insert({ starts_on: parsed.data.startsOn, ends_on: parsed.data.endsOn, label: parsed.data.label });
  if (error) return fail(messages.error.saveFailed);
  refresh();
  revalidatePath(routes.platform.student.classes);
  revalidatePath(routes.platform.student.home);
  return ok("Recesso cadastrado. As aulas fixas desses dias saíram da agenda.");
}

export async function deleteRecessAction(recessId: string): Promise<Result> {
  const supabase = await admin();
  if (!supabase) return DEMO;
  if (!id.safeParse(recessId).success) return INVALID;
  const { error } = await supabase.from("recess_periods").delete().eq("id", recessId);
  if (error) return fail(messages.error.saveFailed);
  refresh();
  revalidatePath(routes.platform.student.classes);
  revalidatePath(routes.platform.student.home);
  return ok("Recesso removido.");
}
