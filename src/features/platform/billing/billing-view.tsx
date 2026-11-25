"use client";

import Link from "next/link";
import { useState } from "react";
import { AlertTriangle, CalendarOff, ChevronLeft, ChevronRight, Clock, FileText, HandCoins, Plus, ReceiptText, Trash2, Wallet } from "lucide-react";
import { EmptyState } from "@/components/feedback";
import { Field } from "@/components/ui/form/text-field";
import { contractRules } from "@/config/contract-policy";
import { routes } from "@/config/routes";
import { cn } from "@/lib/cn";
import { brl, dateBR } from "@/lib/format";
import { monthName, paymentStatusLabel, planPeriodLabel, shiftMonth, type PaymentStatus } from "@/lib/billing";
import type { BillingRow, BillingOverview } from "@/server/repositories/billing";
import { Btn, Card, CardHeader, PageHeader, Pill, Table, Td, Th } from "../components/ui";
import { StatCard } from "../admin/ui";
import { ConfirmButton } from "../courses/confirm-button";
import { inputClass } from "../courses/new-course-form";
import { Toast, useAction } from "../courses/use-action";
import { addRecessAction, deleteRecessAction, markPaidAction, savePaymentAction, undoPaymentAction } from "./actions";

const statusTone: Record<PaymentStatus, "success" | "warning" | "neutral" | "orange" | "purple"> = {
  paid: "success",
  partial: "orange",
  pending: "purple",
  overdue: "warning",
  none: "neutral",
};

const monthHref = (month: string) => `${routes.platform.admin.billing}?mes=${month}`;
const planHref = (studentId: string) => routes.platform.admin.billingStudent(studentId);

/** Mensalidades do mês (área administrativa): quem pagou, quanto e quantas aulas, em uma tela. */
export function BillingView({ data }: { data: BillingOverview }) {
  const { month, summary, rows } = data;
  const contractAlerts = rows.filter((r) => r.contract && r.status === "active");
  const withoutPlan = rows.filter((r) => r.status === "active" && !r.plan);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Mensalidades"
        description="Planos, pagamentos do mês, aulas dadas e recessos, aluno por aluno. Área administrativa: professora e alunos não veem estes valores."
        actions={
          <nav aria-label="Mês" className="flex items-center gap-1 rounded-full bg-card p-1 shadow-card">
            <Link href={monthHref(shiftMonth(month, -1))} className="grid size-9 place-items-center rounded-full text-purple hover:bg-surface" aria-label="Mês anterior">
              <ChevronLeft aria-hidden className="size-4" />
            </Link>
            <span className="min-w-36 text-center text-[0.86rem] font-semibold capitalize text-midnight">{monthName(month)}</span>
            <Link href={monthHref(shiftMonth(month, 1))} className="grid size-9 place-items-center rounded-full text-purple hover:bg-surface" aria-label="Próximo mês">
              <ChevronRight aria-hidden className="size-4" />
            </Link>
          </nav>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon={Wallet} label="Previsto no mês" value={brl(summary.expected)} hint={`${rows.filter((r) => r.plan).length} alunos com plano.`} />
        <StatCard icon={HandCoins} tone="success" label="Recebido" value={brl(summary.received)} hint={`${summary.paid} mensalidades pagas.`} />
        <StatCard
          icon={ReceiptText}
          tone={summary.overdue ? "coral" : "orange"}
          label="A receber"
          value={brl(summary.open)}
          hint={summary.overdue ? `${summary.overdue} em atraso (vencimento dia 05).` : "Nenhuma em atraso."}
        />
        <StatCard
          icon={Clock}
          label="Aulas no mês"
          value={`${summary.lessonsGiven} de ${summary.lessonsScheduled}`}
          hint={`${summary.weeklyHours.toLocaleString("pt-BR")} h por semana na agenda · média ${brl(summary.avgLessonPrice)} por aula.`}
        />
      </div>

      {(withoutPlan.length > 0 || contractAlerts.length > 0 || data.olderOpen.length > 0) && (
        <Card>
          <CardHeader title="Pede atenção" icon={AlertTriangle} />
          <ul className="space-y-2.5 text-[0.86rem]">
            {data.olderOpen.map((o) => (
              <li key={`${o.studentId}-${o.month}`}>
                <Link href={monthHref(o.month)} className="font-semibold text-purple hover:text-purple-deep">{o.name}</Link> não pagou {monthName(o.month)} ({brl(o.amountDue)}).
              </li>
            ))}
            {contractAlerts.map((r) => (
              <li key={`c-${r.studentId}`}>
                <Link href={planHref(r.studentId)} className="font-semibold text-purple hover:text-purple-deep">{r.name}</Link>{" "}
                {r.contract?.kind === "expired"
                  ? `: contrato terminou em ${dateBR(r.contract.date)}. Renovar ou atualizar o plano.`
                  : r.contract?.kind === "notice"
                    ? `: o contrato termina em ${dateBR(r.plan?.contractEnd)}. Aviso de renovação (30 dias) até ${dateBR(r.contract.date)}.`
                    : `: contrato termina em ${dateBR(r.contract?.date)}.`}
              </li>
            ))}
            {withoutPlan.length > 0 && (
              <li>
                Sem plano cadastrado:{" "}
                {withoutPlan.map((r, i) => (
                  <span key={r.studentId}>
                    {i > 0 && ", "}
                    <Link href={planHref(r.studentId)} className="font-semibold text-purple hover:text-purple-deep">{r.name}</Link>
                  </span>
                ))}
                .
              </li>
            )}
          </ul>
        </Card>
      )}

      <Card>
        <CardHeader title="Pagamentos do mês" icon={ReceiptText} description="Marque quando o aluno pagar. Em “Editar” dá para ajustar o valor do mês (proporcional, desconto) e a data." />
        {rows.length === 0 ? (
          <EmptyState size="inline" title="Nenhum aluno ativo" description="Cadastre alunos e os planos deles para acompanhar as mensalidades." />
        ) : (
          <Table>
            <thead>
              <tr>
                <Th>Aluno</Th>
                <Th>Plano</Th>
                <Th>Aulas no mês</Th>
                <Th>Valor</Th>
                <Th>Situação</Th>
                <Th className="text-right">Ação</Th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <PaymentRow key={row.studentId} row={row} month={month} today={data.today} />
              ))}
            </tbody>
          </Table>
        )}
        <p className="mt-4 text-[0.76rem] leading-relaxed text-muted">
          “Aulas no mês” conta pela agenda: dadas até hoje / previstas no mês. Cancelamento com menos de 24h entra como dada (cobrada). Aulas fixas em recesso não contam e aparecem no quadro de recesso.
        </p>
      </Card>

      <RecessCard data={data} />

      <Card>
        <CardHeader title="Regras do contrato" icon={FileText} description="Resumo das cláusulas do contrato de aulas particulares, para consulta rápida." />
        <ul className="grid gap-x-8 gap-y-2.5 text-[0.86rem] sm:grid-cols-2">
          {contractRules.map((r) => (
            <li key={r.clause} className="flex gap-2.5">
              <span className="shrink-0 font-semibold tabular-nums text-purple">{r.clause}</span>
              <span className="text-ink">{r.text}</span>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}

function PaymentRow({ row, month, today }: { row: BillingRow; month: string; today: string }) {
  const { run, pending, result, setResult } = useAction();
  const [editing, setEditing] = useState(false);
  const paid = row.paymentStatus === "paid" || row.paymentStatus === "partial";
  const t = row.tally;

  return (
    <>
      <tr>
        <Td>
          <Link href={planHref(row.studentId)} className="font-semibold text-midnight hover:text-purple">{row.name}</Link>
          {row.status !== "active" && <span className="ml-2 text-[0.72rem] text-muted">(inativo)</span>}
        </Td>
        <Td>
          {row.plan ? (
            <span className="text-[0.82rem]">
              {row.plan.weeklyLessons}x/semana · {planPeriodLabel[row.plan.period]}
              <span className="block text-[0.74rem] text-muted">{row.plan.lessonsPerMonth} aulas/mês · {brl(row.lessonPrice ?? 0)} por aula</span>
            </span>
          ) : (
            <Link href={planHref(row.studentId)} className="text-[0.82rem] font-semibold text-purple">Cadastrar plano</Link>
          )}
        </Td>
        <Td className="tabular-nums">
          <span className="font-semibold text-midnight">{t.given + t.charged}</span>
          <span className="text-muted"> / {t.scheduled + t.charged}</span>
          {(t.cancelled > 0 || t.charged > 0 || t.inRecess > 0) && (
            <span className="block text-[0.72rem] text-muted">
              {[t.cancelled && `${t.cancelled} a repor`, t.charged && `${t.charged} cobrada${t.charged > 1 ? "s" : ""}`, t.inRecess && `${t.inRecess} no recesso`].filter(Boolean).join(" · ")}
            </span>
          )}
        </Td>
        <Td className="tabular-nums">
          {row.amountDue ? brl(row.amountDue) : "—"}
          {row.payment?.paidOn && row.payment.amountPaid !== row.payment.amountDue && <span className="block text-[0.72rem] text-muted">pago {brl(row.payment.amountPaid ?? 0)}</span>}
        </Td>
        <Td>
          <Pill tone={statusTone[row.paymentStatus]}>{paymentStatusLabel[row.paymentStatus]}</Pill>
          {row.payment?.paidOn && <span className="mt-1 block text-[0.72rem] text-muted">em {dateBR(row.payment.paidOn)}</span>}
          {row.daysLate > 0 && <span className="mt-1 block text-[0.72rem] text-warning">{row.daysLate} dia{row.daysLate > 1 ? "s" : ""} de atraso</span>}
        </Td>
        <Td className="text-right">
          <span className="inline-flex flex-wrap justify-end gap-1">
            {!paid && row.amountDue > 0 && (
              <Btn size="sm" variant="soft" loading={pending} onClick={() => run(() => markPaidAction(row.studentId, month, row.amountDue))}>
                Marcar pago
              </Btn>
            )}
            {paid && (
              <Btn size="sm" variant="ghost" disabled={pending} onClick={() => run(() => undoPaymentAction(row.studentId, month))}>
                Desfazer
              </Btn>
            )}
            {(row.plan || row.payment) && (
              <Btn size="sm" variant="ghost" disabled={pending} onClick={() => setEditing((v) => !v)} aria-expanded={editing}>
                Editar
              </Btn>
            )}
          </span>
          <Toast result={result} onClose={() => setResult(null)} />
        </Td>
      </tr>
      {editing && (
        <tr>
          <td colSpan={6} className="border-b border-hairline bg-canvas/60 px-5 py-4 lg:px-6">
            <PaymentForm row={row} month={month} today={today} onDone={() => setEditing(false)} />
          </td>
        </tr>
      )}
    </>
  );
}

function PaymentForm({ row, month, today, onDone }: { row: BillingRow; month: string; today: string; onDone: () => void }) {
  const { run, pending, result, setResult } = useAction();
  const [due, setDue] = useState(String(row.amountDue || ""));
  const [paidValue, setPaidValue] = useState(row.payment?.amountPaid != null ? String(row.payment.amountPaid) : "");
  const [paidOn, setPaidOn] = useState(row.payment?.paidOn ?? "");
  const [note, setNote] = useState(row.payment?.note ?? "");
  const k = `${row.studentId}-${month}`;
  const num = (v: string) => Number(v.replace(",", "."));

  return (
    <form
      className="flex flex-wrap items-end gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        run(
          () =>
            savePaymentAction(row.studentId, {
              month,
              amountDue: num(due),
              amountPaid: paidOn ? num(paidValue || due) : null,
              paidOn: paidOn || null,
              note,
            }),
          onDone,
        );
      }}
    >
      <Field label="Valor do mês (R$)" htmlFor={`due-${k}`}>
        <input id={`due-${k}`} inputMode="decimal" required value={due} onChange={(e) => setDue(e.target.value)} className={cn(inputClass, "w-32")} />
      </Field>
      <Field label="Pago em" htmlFor={`on-${k}`}>
        <input id={`on-${k}`} type="date" max={today} value={paidOn} onChange={(e) => setPaidOn(e.target.value)} className={inputClass} />
      </Field>
      <Field label="Valor pago (R$)" htmlFor={`paid-${k}`}>
        <input id={`paid-${k}`} inputMode="decimal" placeholder={due} disabled={!paidOn} value={paidValue} onChange={(e) => setPaidValue(e.target.value)} className={cn(inputClass, "w-32")} />
      </Field>
      <Field label="Observação" htmlFor={`note-${k}`} className="min-w-48 flex-1">
        <input id={`note-${k}`} maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Ex.: proporcional, Pix" className={inputClass} />
      </Field>
      <Btn type="submit" size="sm" loading={pending}>Salvar</Btn>
      <Btn size="sm" variant="ghost" onClick={onDone} disabled={pending}>Fechar</Btn>
      <Toast result={result} onClose={() => setResult(null)} />
    </form>
  );
}

function RecessCard({ data }: { data: BillingOverview }) {
  const { run, pending, result, setResult } = useAction();
  const [adding, setAdding] = useState(false);
  const year = Number(data.today.slice(0, 4));
  const [startsOn, setStartsOn] = useState(`${year}-12-16`);
  const [endsOn, setEndsOn] = useState(`${year + 1}-01-01`);
  const [label, setLabel] = useState("Recesso de fim de ano");

  return (
    <Card>
      <CardHeader
        title="Recesso"
        icon={CalendarOff}
        description="As aulas fixas dos dias de recesso saem da agenda (da professora e dos alunos). Pelo contrato, as aulas do mês são reorganizadas, por isso a lista mostra quantas cada aluno precisa antecipar ou repor."
        action={
          !adding && (
            <Btn size="sm" variant="soft" onClick={() => setAdding(true)}>
              <Plus aria-hidden />
              Novo recesso
            </Btn>
          )
        }
      />
      {adding && (
        <form
          className="mb-5 flex flex-wrap items-end gap-3 rounded-tile bg-canvas p-3.5"
          onSubmit={(e) => {
            e.preventDefault();
            run(() => addRecessAction({ startsOn, endsOn, label }), () => setAdding(false));
          }}
        >
          <Field label="Nome" htmlFor="recess-label" className="min-w-48 flex-1">
            <input id="recess-label" required maxLength={80} value={label} onChange={(e) => setLabel(e.target.value)} className={inputClass} />
          </Field>
          <Field label="De" htmlFor="recess-from">
            <input id="recess-from" type="date" required value={startsOn} onChange={(e) => setStartsOn(e.target.value)} className={inputClass} />
          </Field>
          <Field label="Até (inclusive)" htmlFor="recess-to">
            <input id="recess-to" type="date" required min={startsOn} value={endsOn} onChange={(e) => setEndsOn(e.target.value)} className={inputClass} />
          </Field>
          <Btn type="submit" size="sm" loading={pending}>Salvar recesso</Btn>
          <Btn size="sm" variant="ghost" onClick={() => setAdding(false)} disabled={pending}>Cancelar</Btn>
        </form>
      )}
      {data.recess.length === 0 ? (
        <EmptyState size="inline" title="Nenhum recesso marcado" description="Cadastre as férias de julho e dezembro para a agenda se ajustar sozinha." />
      ) : (
        <ul className="space-y-4">
          {data.recess.map((r) => (
            <li key={r.id} className="rounded-tile border border-hairline p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-[0.9rem] font-semibold text-midnight">
                  {r.label} <span className="font-normal text-muted">· {dateBR(r.startsOn)} a {dateBR(r.endsOn)}</span>
                </p>
                <ConfirmButton confirmLabel="Sim, remover" pending={pending} onConfirm={() => run(() => deleteRecessAction(r.id))}>
                  <Trash2 aria-hidden />
                  Remover
                </ConfirmButton>
              </div>
              <p className="mt-1 text-[0.8rem] text-muted">
                {r.lessons ? `${r.lessons} aulas fixas caem neste período e precisam ser reorganizadas.` : "Nenhuma aula fixa cai neste período."}
              </p>
              {r.students.length > 0 && (
                <ul className="mt-3 flex flex-wrap gap-2">
                  {r.students.map((s) => (
                    <li key={s.studentId}>
                      <Link href={planHref(s.studentId)} className="inline-flex items-center gap-1.5 rounded-full bg-surface px-3 py-1 text-[0.78rem] font-semibold text-purple hover:bg-lilac">
                        {s.name} <span className="tabular-nums text-midnight">{s.lessons}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ul>
      )}
      <Toast result={result} onClose={() => setResult(null)} />
    </Card>
  );
}
