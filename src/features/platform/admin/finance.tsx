import { BarChart3, CalendarClock, CalendarOff, CreditCard, FileSignature, HandCoins, ReceiptText, Tags, Wallet } from "lucide-react";
import { brl, dateBR, monthLabel } from "@/lib/format";
import { planPeriodLabel, type PlanPeriod } from "@/lib/billing";
import { weekdayNames } from "@/lib/lessons";
import type { AdminFinance } from "@/server/repositories/admin";
import { Card, CardHeader, PageHeader } from "../components/ui";
import { BarList, PendingMetric, StatCard } from "./ui";
import { PricingSimulator } from "./pricing-simulator";

/**
 * Financeiro das aulas particulares (área de métricas). Só agregados vindos de admin_finance():
 * nenhum nome, nenhum valor individual. A operação (quem pagou) fica com a professora.
 */
export function AdminFinanceView({ data }: { data: AdminFinance }) {
  const { plans, current, open, schedule, contracts } = data;
  const coverage = plans.active_students ? Math.round((plans.with_plan / plans.active_students) * 100) : 0;
  const hourlyRevenue = schedule.weekly_hours ? plans.monthly_expected / (schedule.weekly_hours * 4) : 0;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Financeiro e comercial"
        description="Receita das aulas particulares, ocupação da agenda e preço por aula. Números agregados: quem pagou e quanto, por aluno, fica na área da professora."
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon={Wallet} label="Receita mensal prevista" value={brl(plans.monthly_expected)} hint={`${plans.with_plan} de ${plans.active_students} alunos ativos com plano (${coverage}%).`} />
        <StatCard icon={HandCoins} tone="success" label={`Recebido em ${monthLabel(data.month.slice(0, 7))}`} value={brl(current.received)} hint={`${current.paid_count} mensalidades pagas.`} />
        <StatCard
          icon={ReceiptText}
          tone={open.overdue ? "coral" : "orange"}
          label="Em aberto no mês"
          value={brl(open.amount)}
          hint={`${open.pending} a vencer · ${open.overdue} em atraso.`}
        />
        <StatCard
          icon={Tags}
          label="Valor médio por aula"
          value={brl(plans.avg_lesson_price)}
          hint={plans.with_plan ? `De ${brl(plans.min_lesson_price)} a ${brl(plans.max_lesson_price)} · ${plans.lessons_per_month} aulas/mês contratadas.` : "Sem planos cadastrados."}
        />
      </div>

      <PricingSimulator
        bands={data.price_bands.map((b) => ({
          weeklyLessons: b.weekly_lessons,
          lessonPrice: Number(b.lesson_price),
          students: b.students,
          lessonsPerMonth: b.lessons_per_month,
          monthlyFee: Number(b.monthly_fee),
        }))}
      />

      <div className="grid gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader title="Valor por aula hoje" icon={BarChart3} description="Quantos alunos em cada faixa de preço e frequência." />
          <BarList
            items={data.price_bands.map((b) => ({ label: `${brl(Number(b.lesson_price))} por aula · ${b.weekly_lessons}x/semana`, value: b.students }))}
            empty="Nenhum plano cadastrado."
          />
        </Card>
        <Card>
          <CardHeader title="Preço conforme a época" icon={Tags} description="Valor médio por aula pelo ano em que o preço atual começou a valer." />
          <BarList
            items={data.price_by_year.map((y) => ({ label: `${y.year ?? "Sem data"} · média ${brl(Number(y.avg_lesson_price))}`, value: y.students }))}
            empty="Preencha “valor atual desde” nos planos."
          />
        </Card>
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader
            title="Agenda"
            icon={CalendarClock}
            description={`${schedule.weekly_hours.toLocaleString("pt-BR")} h de aula por semana em ${schedule.slots} horários fixos · receita média de ${brl(hourlyRevenue)} por hora dada.`}
          />
          <BarList
            items={[1, 2, 3, 4, 5, 6, 0]
              .map((d) => ({ label: weekdayNames[d], value: Number(schedule.by_weekday[String(d)] ?? 0) }))
              .filter((i) => i.value > 0)}
            empty="Nenhum horário fixo cadastrado."
          />
        </Card>
        <Card>
          <CardHeader title="Recebido por mês" icon={HandCoins} description="Últimos 12 meses, pelo que foi registrado como pago." />
          <BarList items={data.monthly.filter((m) => m.received > 0 || m.due > 0).map((m) => ({ label: monthLabel(m.month), value: Number(m.received) }))} empty="Nenhum pagamento registrado ainda." />
        </Card>
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader title="Contratos" icon={FileSignature} />
          <ul className="space-y-2 text-[0.86rem] text-ink">
            <li><strong className="tabular-nums text-midnight">{contracts.notice_due_30d}</strong> com prazo de aviso de renovação nos próximos 30 dias</li>
            <li><strong className="tabular-nums text-midnight">{contracts.ending_60d}</strong> terminando nos próximos 60 dias</li>
            <li><strong className="tabular-nums text-midnight">{contracts.expired}</strong> com vigência vencida e plano ativo</li>
          </ul>
          <div className="mt-5">
            <BarList
              items={Object.entries(plans.by_period).map(([period, value]) => ({ label: planPeriodLabel[period as PlanPeriod] ?? period, value: value ?? 0 }))}
              empty="Sem planos."
            />
          </div>
        </Card>
        <Card>
          <CardHeader title="Recessos marcados" icon={CalendarOff} />
          {data.recess.length === 0 ? (
            <p className="text-[0.86rem] text-muted">Nenhum recesso futuro cadastrado.</p>
          ) : (
            <ul className="space-y-2 text-[0.86rem] text-ink">
              {data.recess.map((r) => (
                <li key={`${r.starts_on}-${r.ends_on}`}>
                  <strong className="text-midnight">{r.label}</strong> · {dateBR(r.starts_on)} a {dateBR(r.ends_on)}
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <Card>
        <CardHeader title="Vendas online (próxima integração)" icon={CreditCard} description="Cursos e assinaturas vendidos pelo site entram aqui quando o checkout for integrado." />
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          <PendingMetric icon={CreditCard} label="Vendas confirmadas" source="checkout e pagamentos" />
          <PendingMetric icon={ReceiptText} label="Assinaturas ativas" source="cobrança recorrente" />
          <PendingMetric icon={BarChart3} label="Receita por curso" prefix="R$ " source="compras vinculadas aos cursos" />
        </div>
      </Card>
    </div>
  );
}
