"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { routes } from "@/config/routes";
import { requireFinance } from "@/server/auth/finance";
import type { ActionState } from "@/domain/types";

const month = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/).transform(s => s + "-01");
const money = z.string().regex(/^\d{1,6}([.,]\d{1,2})?$/).transform(s => Number(s.replace(",", "."))).pipe(z.number().max(100000));
const optionalDate = z.union([z.iso.date(), z.literal("")]).transform(v => v || null);
const condition = z.object({
  start: optionalDate, end: optionalDate, due: z.union([z.literal(""), z.coerce.number().int().min(1).max(28)]),
  student: z.uuid(), month, label: z.string().trim().max(100), amount: money, discount: money,
  weekly: z.coerce.number().int().min(1).max(7), lessons: z.coerce.number().int().min(1).max(40),
  note: z.string().trim().max(500)
}).refine(v => v.discount <= v.amount && (!v.start || !v.end || v.start < v.end));
function result(error: { message: string } | null, message: string): NonNullable<ActionState> {
  if (error) return { ok: false, message: "Não foi possível salvar. Confira os campos e eventuais vínculos já confirmados." };
  revalidatePath(routes.platform.management.home, "layout");
  revalidatePath(routes.platform.teacher.home);
  revalidatePath(routes.platform.student.classes);
  revalidatePath(routes.platform.student.home);
  return { ok: true, message };
}
const invalid = { ok: false as const, message: "Confira os valores e a competência informados." };

export async function saveCondition(_prev: ActionState, form: FormData) {
  const db = await requireFinance();
  const parsed = condition.safeParse(Object.fromEntries(form));
  if (!parsed.success) return invalid;
  const v = parsed.data;
  const { error } = await db.from("student_plans").insert({ student_id: v.student, effective_month: v.month,
    monthly_fee: Math.round((v.amount-v.discount)*100)/100, discount: v.discount, weekly_lessons: v.weekly, lessons_per_month: v.lessons,
    contract_start: v.start, contract_end: v.end, due_day: v.due || null, plan_label: v.label || null, note: v.note || null, inactive: form.get("intent") === "end" });
  return result(error,"Condição registrada no histórico.");
}

export async function saveRate(_prev: ActionState, form: FormData) {
  const db = await requireFinance();
  const parsed = z.object({label:z.string().trim().min(1).max(100),month,rate:money}).safeParse(Object.fromEntries(form));
  if (!parsed.success) return invalid;
  const {label,month:since_month,rate:hourly} = parsed.data;
  const { error } = await db.from("financial_rates").insert({ label, since_month, hourly, archived: form.get("intent")==="end" });
  return result(error,"Versão da tabela comercial registrada.");
}

export async function confirmNovember(_prev: ActionState, form: FormData) {
  const db = await requireFinance();
  const student = z.uuid().safeParse(form.get("student"));
  if (!student.success || !form.has("confirmed")) return {ok:false as const,message:"Escolha um cadastro e confirme a conferência."};
  const schedule = form.has("schedule");
  const anchor = form.get("anchor");
  if (schedule && !z.iso.date().safeParse(anchor).success) return {ok:false as const,message:"Informe a partir de qual data os horários valem."};
  const { error } = await db.rpc("confirm_november",{p_name:form.get("source"),p_student:student.data,p_condition:form.has("condition"),
    p_schedule:schedule,p_anchor:schedule?anchor:null});
  return result(error,"Vínculo e campos selecionados confirmados.");
}

