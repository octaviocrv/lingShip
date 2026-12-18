"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { messages } from "@/config/messages";
import { routes } from "@/config/routes";
import type { ActionState } from "@/domain/types";
import { localDate } from "@/lib/lessons";
import { isMonth, monthStart } from "@/lib/billing";

import { requireFinance } from "@/server/auth/finance";


type Result = NonNullable<ActionState>;
const ok = (message: string): Result => ({ ok: true, message });
const fail = (message: string): Result => ({ ok: false, message });
const INVALID = fail("Item inválido. Atualize a página e tente de novo.");

const id = z.uuid();
const money = z.number({ error: "Informe um valor." }).min(0, "O valor não pode ser negativo.").max(100000, "Valor alto demais.").transform((v) => Math.round(v * 100) / 100);
const date = z.iso.date("Informe uma data válida.");
const optionalDate = z.union([date, z.literal(""), z.null()]).optional().transform((v) => v || null);
const optionalNote = (max: number) => z.string().trim().max(max, `Use até ${max} caracteres.`).optional().transform((v) => v || null);

function refresh() {
  revalidatePath(routes.platform.management.billing, "layout");
  revalidatePath(routes.platform.management.finance);
  revalidatePath(routes.platform.teacher.home);
  // o aluno vê o status da fatura em Configurações > Pagamentos
  revalidatePath(routes.platform.student.settings);
}

/* ----------------------------------------------------------------------------------------- */
/* Plano do aluno                                                                            */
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
  const supabase = await requireFinance();
  if (!id.safeParse(studentId).success) return INVALID;
  const parsed = paymentSchema.safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0].message);
  const p = parsed.data;
  if (p.paidOn && p.paidOn > localDate(Date.now())) return fail("Informe uma data de recebimento até hoje.");
  const { error } = await supabase.from("payments").upsert(
    // sem `note` no pedido (atalho "Marcar pago"), a observação que já existe é preservada
    { student_id: studentId, ref_month: monthStart(p.month), amount_due: p.amountDue, amount_paid: p.amountPaid, paid_on: p.paidOn, ...(input.note !== undefined ? { note: p.note } : {}) },
    { onConflict: "student_id,ref_month" },
  );
  if (error) return fail(messages.error.saveFailed);
  refresh();
  return ok(p.paidOn ? "Pagamento registrado." : "Mensalidade salva.");
}

/** Desfaz o pagamento (volta a "a receber"), mantendo o valor combinado do mês. */
export async function undoPaymentAction(studentId: string, month: string): Promise<Result> {
  const supabase = await requireFinance();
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
  const supabase = await requireFinance();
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
  const supabase = await requireFinance();
  if (!id.safeParse(recessId).success) return INVALID;
  const { error } = await supabase.from("recess_periods").delete().eq("id", recessId);
  if (error) return fail(messages.error.saveFailed);
  refresh();
  revalidatePath(routes.platform.student.classes);
  revalidatePath(routes.platform.student.home);
  return ok("Recesso removido.");
}
