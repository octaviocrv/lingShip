"use client";

import Link from "next/link";
import { useState } from "react";
import { Calculator, History, Wallet } from "lucide-react";
import { EmptyState } from "@/components/feedback";
import { Field } from "@/components/ui/form/text-field";
import { contractPolicy } from "@/config/contract-policy";
import { routes } from "@/config/routes";
import { cn } from "@/lib/cn";
import { brl, dateBR } from "@/lib/format";
import {
  contractEndFor,
  earlyTerminationFee,
  monthName,
  paymentStatus,
  paymentStatusLabel,
  planPeriodLabel,
  proRata,
  renewalNoticeBy,
  suggestedLessonsPerMonth,
  type PlanPeriod,
} from "@/lib/billing";
import type { StudentBilling } from "@/server/repositories/billing";
import { Btn, Card, CardHeader, Pill } from "../components/ui";
import { ConfirmButton } from "../courses/confirm-button";
import { inputClass } from "../courses/new-course-form";
import { Toast, useAction } from "../courses/use-action";
import { deletePlanAction, savePlanAction } from "./actions";

const selectClass = `${inputClass} cursor-pointer`;
const periods = Object.keys(planPeriodLabel) as PlanPeriod[];
const num = (v: string) => Number(v.replace(",", "."));

/** Plano e pagamentos de um aluno (área administrativa): o que contratou, quanto paga e o histórico. */
export function PlanPanel({ studentId, billing }: { studentId: string; billing: StudentBilling }) {
  const { plan, today } = billing;
  const { run, pending, result, setResult } = useAction();
  const [period, setPeriod] = useState<PlanPeriod>(plan?.period ?? "monthly");
  const [weekly, setWeekly] = useState(plan?.weeklyLessons ?? 1);
  const [lessons, setLessons] = useState(String(plan?.lessonsPerMonth ?? 4));
  const [fee, setFee] = useState(plan ? String(plan.monthlyFee) : "");
  const [dueDay, setDueDay] = useState(plan?.dueDay ?? contractPolicy.dueDay);
  const [start, setStart] = useState(plan?.contractStart ?? "");
  const [end, setEnd] = useState(plan?.contractEnd ?? "");
  const [feeSince, setFeeSince] = useState(plan?.feeSince ?? "");
  const [note, setNote] = useState(plan?.note ?? "");

  const lessonsN = Math.max(0, Math.floor(num(lessons) || 0));
  const feeN = num(fee) || 0;
  const perLesson = lessonsN ? feeN / lessonsN : 0;
  const draft = { monthlyFee: feeN, lessonsPerMonth: lessonsN || 1, dueDay, contractEnd: end || null };
  const prorata = start && feeN && billing.slots.length ? proRata(draft, billing.slots, start) : null;
  const termination = end ? earlyTerminationFee(draft, today) : null;

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader title="Plano contratado" icon={Wallet} description="Período, frequência e valor. O valor por aula é calculado sozinho. A professora e o aluno não veem estes dados." />
        <form
          className="space-y-5"
          onSubmit={(e) => {
            e.preventDefault();
            run(() =>
              savePlanAction(studentId, {
                period,
                weeklyLessons: weekly,
                lessonsPerMonth: lessonsN,
                monthlyFee: feeN,
                dueDay,
                contractStart: start || null,
                contractEnd: end || null,
                feeSince: feeSince || null,
                note,
              }),
            );
          }}
        >
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Field label="Plano" htmlFor="plan-period">
              <select
                id="plan-period"
                value={period}
                onChange={(e) => {
                  const next = e.target.value as PlanPeriod;
                  setPeriod(next);
                  if (start && !plan?.contractEnd) setEnd(contractEndFor(start, next));
                }}
                className={selectClass}
              >
                {periods.map((p) => (
                  <option key={p} value={p}>{planPeriodLabel[p]}</option>
                ))}
              </select>
            </Field>
            <Field label="Aulas por semana" htmlFor="plan-weekly">
              <select
                id="plan-weekly"
                value={weekly}
                onChange={(e) => {
                  const w = Number(e.target.value);
                  // acompanha a sugestão enquanto a professora não mexeu nas aulas do mês
                  if (lessonsN === suggestedLessonsPerMonth(weekly)) setLessons(String(suggestedLessonsPerMonth(w)));
                  setWeekly(w);
                }}
                className={selectClass}
              >
                {[1, 2, 3, 4, 5].map((n) => (
                  <option key={n} value={n}>{n}x por semana</option>
                ))}
              </select>
            </Field>
            <Field label="Aulas no mês" htmlFor="plan-lessons">
              <input id="plan-lessons" inputMode="numeric" required value={lessons} onChange={(e) => setLessons(e.target.value)} className={inputClass} />
            </Field>
            <Field label="Mensalidade (R$)" htmlFor="plan-fee">
              <input id="plan-fee" inputMode="decimal" required value={fee} onChange={(e) => setFee(e.target.value)} placeholder="400" className={inputClass} />
            </Field>
          </div>

          <p className="rounded-tile bg-surface px-4 py-3 text-[0.86rem] text-midnight">
            Valor por aula: <strong className="tabular-nums">{brl(perLesson)}</strong>
            <span className="text-muted"> · {brl(perLesson)} por hora de aula ({lessonsN} aulas de 1h no mês)</span>
          </p>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Field label="Vencimento (dia)" htmlFor="plan-due">
              <input id="plan-due" type="number" min={1} max={28} required value={dueDay} onChange={(e) => setDueDay(Number(e.target.value))} className={inputClass} />
            </Field>
            <Field label="Início do contrato" htmlFor="plan-start">
              <input
                id="plan-start"
                type="date"
                value={start}
                onChange={(e) => {
                  setStart(e.target.value);
                  if (e.target.value && !end) setEnd(contractEndFor(e.target.value, period));
                }}
                className={inputClass}
              />
            </Field>
            <Field label="Fim da vigência" htmlFor="plan-end">
              <input id="plan-end" type="date" min={start || undefined} value={end} onChange={(e) => setEnd(e.target.value)} className={inputClass} />
            </Field>
            <Field label="Valor atual desde" htmlFor="plan-since">
              <input id="plan-since" type="date" value={feeSince} onChange={(e) => setFeeSince(e.target.value)} className={inputClass} />
            </Field>
          </div>
          <Field label="Observação" htmlFor="plan-note">
            <input id="plan-note" maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Ex.: valor antigo de 2025, revisar em janeiro" className={inputClass} />
          </Field>

          <div className="flex flex-wrap gap-2">
            <Btn type="submit" loading={pending}>{plan ? "Salvar alterações" : "Cadastrar plano"}</Btn>
            {plan && (
              <ConfirmButton confirmLabel="Sim, remover plano" pending={pending} onConfirm={() => run(() => deletePlanAction(studentId))}>
                Remover plano
              </ConfirmButton>
            )}
          </div>
        </form>
        <Toast result={result} onClose={() => setResult(null)} />
      </Card>

      <Card>
        <CardHeader title="Contas do contrato" icon={Calculator} description="Calculadas com os valores acima (mesmo antes de salvar)." />
        <ul className="space-y-3 text-[0.86rem] text-ink">
          <li>
            <strong className="text-midnight">Primeiro mês proporcional (4.2):</strong>{" "}
            {prorata
              ? `${prorata.lessons} aula${prorata.lessons === 1 ? "" : "s"} entre ${dateBR(start)} e ${dateBR(prorata.until)} = ${brl(prorata.amount)}.`
              : "informe o início do contrato e cadastre os horários fixos na aba Aulas."}
          </li>
          <li>
            <strong className="text-midnight">Aviso de não renovação (7.1):</strong>{" "}
            {end ? `até ${dateBR(renewalNoticeBy(end))} (30 dias antes do fim, ${dateBR(end)}).` : "sem fim de vigência cadastrado."}
          </li>
          <li>
            <strong className="text-midnight">Multa se encerrar hoje (7.3):</strong>{" "}
            {termination && termination.months > 0
              ? `${termination.months} ${termination.months === 1 ? "mês restante" : "meses restantes"} × ${brl(feeN)} × 15% = ${brl(termination.fee)}.`
              : "não se aplica (sem vigência em aberto)."}
          </li>
        </ul>
      </Card>

      <Card>
        <CardHeader
          title="Histórico de pagamentos"
          icon={History}
          action={<Link href={routes.platform.admin.billing} className="text-[0.8rem] font-semibold text-purple hover:text-purple-deep">Ir para Mensalidades →</Link>}
        />
        {billing.payments.length === 0 ? (
          <EmptyState size="inline" title="Nenhum pagamento registrado" description="Os pagamentos marcados em Mensalidades aparecem aqui." />
        ) : (
          <ul className="divide-y divide-hairline">
            {billing.payments.map((p) => {
              const status = paymentStatus(p.month, plan, p, today);
              return (
                <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-[0.86rem]">
                  <span className="font-semibold capitalize text-midnight">{monthName(p.month)}</span>
                  <span className="flex flex-wrap items-center gap-3">
                    <span className={cn("tabular-nums", status === "paid" ? "text-ink" : "text-muted")}>
                      {brl(p.amountPaid ?? p.amountDue)}
                      {p.paidOn && <span className="text-muted"> em {dateBR(p.paidOn)}</span>}
                    </span>
                    <Pill tone={status === "paid" ? "success" : status === "overdue" ? "warning" : "neutral"}>{paymentStatusLabel[status]}</Pill>
                  </span>
                  {p.note && <span className="w-full text-[0.76rem] text-muted">{p.note}</span>}
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </div>
  );
}
