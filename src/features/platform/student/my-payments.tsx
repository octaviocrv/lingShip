import { AlertCircle, CheckCircle2, Clock, CreditCard } from "lucide-react";
import { dateBR, brl } from "@/lib/format";
import { monthName, type PaymentStatus } from "@/lib/billing";
import type { PlanTier } from "@/config/plan-tiers";
import type { MyBilling, MyInvoice } from "@/server/repositories/my-billing";
import { Card, CardHeader, Pill, Table, Td, Th } from "../components/ui";

const statusView: Record<PaymentStatus, { label: string; tone: "success" | "warning" | "orange" | "neutral"; icon: typeof Clock }> = {
  paid: { label: "Pago", tone: "success", icon: CheckCircle2 },
  partial: { label: "Pago em parte", tone: "warning", icon: AlertCircle },
  pending: { label: "Em aberto", tone: "neutral", icon: Clock },
  overdue: { label: "Atrasado", tone: "orange", icon: AlertCircle },
  none: { label: "Em aberto", tone: "neutral", icon: Clock },
};

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Seção "Pagamentos" das Configurações do aluno: plano, próxima fatura e histórico (só leitura). */
export function MyPayments({ billing, tier = null }: { billing: MyBilling; tier?: PlanTier | null }) {
  const { plan, invoices } = billing;
  const next = invoices.filter((i) => i.status !== "paid" && i.status !== "partial").at(-1) ?? null;
  const history = invoices.filter((i) => !i.upcoming);

  return (
    <Card className="xl:col-span-2">
      <CardHeader title="Pagamentos" icon={CreditCard} description="Visualize seu plano e acompanhe suas faturas." />

      {billing.pendingMigration ? (
        <p className="text-[0.86rem] text-muted">Esta área ainda não está disponível. Fale com a Vanessa.</p>
      ) : (
        <>
          {plan ? (
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-tile bg-surface p-5">
                <p className="text-[0.75rem] font-bold uppercase tracking-[0.12em] text-purple">Seu plano</p>
                <p className="mt-2 font-serif text-[1.25rem] font-semibold text-midnight">{tier ? tier.name : plan.label}</p>
                <p className="mt-1 text-[0.84rem] text-muted">
                  {plan.weeklyLessons}x por semana
                  {plan.period ? ` · ${plan.period}` : ""}
                </p>
                <p className="mt-3 text-[0.9rem] text-ink">
                  <span className="text-[1.25rem] font-semibold text-midnight">{brl(plan.monthlyFee)}</span> por mês
                  {plan.dueDay ? ` · vence todo dia ${String(plan.dueDay).padStart(2, "0")}` : ""}
                </p>
                {plan.contractEnd && <p className="mt-1 text-[0.78rem] text-muted">Vigência até {dateBR(plan.contractEnd)}</p>}
              </div>
              <NextInvoice invoice={next} />
            </div>
          ) : (
            <p className="rounded-tile bg-surface p-5 text-[0.86rem] text-muted">Seu plano ainda não foi cadastrado. A Vanessa vai combinar os valores com você.</p>
          )}

          <h3 className="mb-3 mt-7 text-[0.95rem] font-semibold text-midnight">Histórico</h3>
          {history.length === 0 ? (
            <p className="text-[0.86rem] text-muted">Nenhum pagamento realizado</p>
          ) : (
            <Table>
              <thead>
                <tr>
                  <Th>Referência</Th>
                  <Th>Data</Th>
                  <Th className="text-right">Valor</Th>
                  <Th>Status</Th>
                </tr>
              </thead>
              <tbody>
                {history.map((i) => {
                  const view = statusView[i.status];
                  return (
                    <tr key={i.month} className="transition-colors hover:bg-snow/60">
                      <Td className="font-medium text-midnight">{capitalize(monthName(i.month))}</Td>
                      <Td className="text-muted">{i.paidOn ? `Pago em ${dateBR(i.paidOn)}` : `Vence em ${dateBR(i.dueOn)}`}</Td>
                      <Td className="text-right font-semibold tabular-nums text-midnight">{brl(i.amountPaid ?? i.amountDue)}</Td>
                      <Td>
                        <Pill tone={view.tone} icon={view.icon}>
                          {view.label}
                        </Pill>
                      </Td>
                    </tr>
                  );
                })}
              </tbody>
            </Table>
          )}
          <p className="mt-4 text-[0.78rem] leading-relaxed text-muted">
            O pagamento é confirmado pela Vanessa depois de receber. Quando ela registrar, o status muda para “Pago” aqui. Dúvidas sobre valores ou datas: fale com ela.
          </p>
        </>
      )}
    </Card>
  );
}

function NextInvoice({ invoice }: { invoice: MyInvoice | null }) {
  if (!invoice) {
    return (
      <div className="rounded-tile bg-lilac p-5">
        <p className="text-[0.75rem] font-bold uppercase tracking-[0.12em] text-purple">Próxima fatura</p>
        <p className="mt-2 text-[0.88rem] text-ink">Nenhuma fatura em aberto. Tudo certo por aqui.</p>
      </div>
    );
  }
  const view = statusView[invoice.status];
  return (
    <div className="rounded-tile bg-lilac p-5">
      <div className="flex items-start justify-between gap-3">
        <p className="text-[0.75rem] font-bold uppercase tracking-[0.12em] text-purple">{invoice.status === "overdue" ? "Fatura em atraso" : "Próxima fatura"}</p>
        <Pill tone={view.tone} icon={view.icon}>
          {view.label}
        </Pill>
      </div>
      <p className="mt-2 font-serif text-[1.25rem] font-semibold text-midnight">{capitalize(monthName(invoice.month))}</p>
      <p className="mt-3 text-[0.9rem] text-ink">
        <span className="text-[1.25rem] font-semibold text-midnight">{brl(invoice.amountDue)}</span> · vence em {dateBR(invoice.dueOn)}
      </p>
    </div>
  );
}
