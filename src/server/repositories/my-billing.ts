import "server-only";
import { backendMode } from "@/config/env";
import { currentMonth, dueDate, paymentStatus, planPeriodLabel, shiftMonth, type Payment, type PaymentStatus, type PlanPeriod } from "@/lib/billing";
import { localDate } from "@/lib/lessons";
import { createClient } from "../supabase/server";
import { isMissingSchema } from "./lessons";

/**
 * Plano e faturas do PRÓPRIO aluno (Configurações > Pagamentos). Lê só pela função my_billing(),
 * que devolve apenas as linhas e colunas dele; as tabelas de financeiro seguem fechadas para o aluno.
 * Quem confirma o pagamento é a Vanessa, em Administração > Mensalidades.
 */

export type MyInvoice = {
  /** "aaaa-mm" */
  month: string;
  /** vencimento, "aaaa-mm-dd" */
  dueOn: string;
  amountDue: number;
  amountPaid: number | null;
  paidOn: string | null;
  status: PaymentStatus;
  /** fatura gerada a partir do plano, ainda sem registro da Vanessa */
  upcoming: boolean;
};

export type MyBilling = {
  /** a migração 20261206000000 ainda não foi aplicada no banco */
  pendingMigration?: boolean;
  plan: { label: string; period: string | null; weeklyLessons: number; monthlyFee: number; dueDay: number | null; contractEnd: string | null } | null;
  invoices: MyInvoice[];
};

type Raw = {
  plan: { label: string | null; period: PlanPeriod | null; weekly_lessons: number; monthly_fee: number | string | null; due_day: number | null; contract_end: string | null } | null;
  payments: { month: string; amount_due: number | string; amount_paid: number | string | null; paid_on: string | null }[];
};

/** Quantas faturas futuras (além do mês atual) aparecem a partir do plano. */
const UPCOMING_MONTHS = 2;

export async function getMyBilling(): Promise<MyBilling> {
  const empty: MyBilling = { plan: null, invoices: [] };
  if (backendMode !== "supabase") return empty;

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("my_billing");
  if (isMissingSchema(error) || error?.code === "PGRST202" || error?.code === "42883") return { ...empty, pendingMigration: true };
  if (error) throw new Error("Falha ao carregar pagamentos");

  const raw = data as Raw | null;
  const today = localDate(Date.now());
  const rawPlan = raw?.plan ?? null;
  const fee = rawPlan?.monthly_fee == null ? null : Number(rawPlan.monthly_fee);
  const plan = rawPlan && fee !== null
    ? {
        label: rawPlan.label?.trim() || (rawPlan.period ? `Plano ${planPeriodLabel[rawPlan.period].toLowerCase()}` : "Aulas particulares"),
        period: rawPlan.period ? planPeriodLabel[rawPlan.period] : null,
        weeklyLessons: rawPlan.weekly_lessons,
        monthlyFee: fee,
        dueDay: rawPlan.due_day,
        contractEnd: rawPlan.contract_end,
      }
    : null;

  const toInvoice = (p: Payment, upcoming: boolean): MyInvoice => {
    const status = paymentStatus(p.month, plan ? { dueDay: plan.dueDay } : null, p, today);
    return { month: p.month, dueOn: dueDate(p.month, plan?.dueDay ?? undefined), amountDue: p.amountDue, amountPaid: p.amountPaid, paidOn: p.paidOn, status, upcoming };
  };

  const registered = (raw?.payments ?? []).map((r) =>
    toInvoice({ id: r.month, studentId: "", month: r.month, amountDue: Number(r.amount_due), amountPaid: r.amount_paid === null ? null : Number(r.amount_paid), paidOn: r.paid_on, note: null }, false),
  );

  // faturas do mês atual e dos próximos, de acordo com o plano, quando a Vanessa ainda não registrou
  const known = new Set(registered.map((i) => i.month));
  const generated: MyInvoice[] = [];
  if (plan) {
    const now = currentMonth();
    for (let i = 0; i <= UPCOMING_MONTHS; i++) {
      const month = shiftMonth(now, i);
      if (known.has(month)) continue;
      if (plan.contractEnd && `${month}-01` > plan.contractEnd) break;
      generated.push(toInvoice({ id: month, studentId: "", month, amountDue: plan.monthlyFee, amountPaid: null, paidOn: null, note: null }, true));
    }
  }

  // mais recente primeiro (as próximas faturas ficam no topo)
  const invoices = [...registered, ...generated].sort((a, b) => b.month.localeCompare(a.month));
  return { plan, invoices };
}
