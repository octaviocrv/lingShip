import Link from "next/link";
import {
  BookOpenCheck,
  CalendarClock,
  CalendarDays,
  CircleAlert,
  CircleDollarSign,
  KeyRound,
  Layers,
  TrendingUp,
  Users,
} from "lucide-react";
import { EmptyState } from "@/components/feedback";
import { routes } from "@/config/routes";
import { productionKindLabel, type ProductionKind } from "@/domain/types";
import { brl, dateTimeBR, int, monthLabel } from "@/lib/format";
import { addDays, dayLabel, hourLabel, localDate, localTime } from "@/lib/lessons";
import type { AdminFinance, AdminOverview, AdminReviewUsage, ProductionTrend } from "@/server/repositories/admin";
import type { AgendaItem } from "@/server/repositories/lessons";
import { Card, CardHeader, CardLink, PageHeader } from "../components/ui";
import { kindColor, MultiLine } from "../student/journey/viz";
import { Check, StatCard } from "./ui";

const a = routes.platform.admin;

export type OverviewLive = {
  agenda: { now: number; items: AgendaItem[] };
  pendingReviews: number;
  finance: AdminFinance | null;
  trend: ProductionTrend;
};

/** Dashboard geral: números do dia, evolução dos alunos e agenda; pontos de atenção no fim. */
export function AdminOverviewView({ data, review = null, live }: { data: AdminOverview; review?: AdminReviewUsage | null; live: OverviewLive }) {
  const { students: st, users: us } = data;
  const { agenda, finance, trend } = live;

  const today = localDate(agenda.now);
  const happening = agenda.items.filter((i) => i.kind !== "cancelled");
  const todayCount = happening.filter((i) => localDate(i.start) === today).length;
  const upcoming = happening.filter((i) => new Date(i.end).getTime() >= agenda.now).slice(0, 6);

  const months = trend.months.map((key) => ({ key, label: monthLabel(key) }));
  const series = (Object.entries(trend.byKind) as [ProductionKind, number[]][])
    .map(([kind, values]) => ({ id: kind, label: productionKindLabel[kind] ?? kind, color: kindColor[kind] ?? kindColor.other, values }))
    .sort((x, y) => sum(y.values) - sum(x.values));

  const attention = [
    { ok: st.without_email === 0, text: `${st.without_email} de ${st.total} alunos sem e-mail cadastrado (necessário para criar o acesso).` },
    { ok: st.without_surname === 0, text: `${st.without_surname} alunos só com o primeiro nome (falta o sobrenome).` },
    { ok: st.without_goal === 0, text: `${st.without_goal} alunos sem objetivo registrado.` },
    { ok: data.consents.minors_without === 0, text: `${data.consents.minors_without} menores de idade sem consentimento do responsável registrado.` },
  ];

  return (
    <div className="space-y-6">
      <PageHeader title="Administração" description="Visão técnica e operacional da plataforma." eyebrow={`Atualizado em ${dateTimeBR(data.generated_at)}`} />

      <section aria-label="Resumo do dia" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon={Users} label="Alunos ativos" value={int(st.active)} hint={`${st.total} cadastrados · ${st.paused} pausados`} action={<Link href={a.students} className="rounded text-[0.72rem] font-semibold text-purple hover:underline">Ver alunos</Link>} />
        <StatCard icon={CalendarDays} tone="success" label="Aulas hoje" value={int(todayCount)} hint={`${happening.length} aula(s) nos próximos 7 dias`} />
        <StatCard icon={BookOpenCheck} tone="orange" label="Tarefas pendentes" value={int(live.pendingReviews)} hint={live.pendingReviews ? "Entregas esperando devolutiva da professora." : "Nenhuma entrega esperando devolutiva."} />
        <StatCard
          icon={CircleDollarSign}
          tone="coral"
          label="Receita do mês"
          value={finance ? brl(finance.current.received) : "—"}
          hint={finance ? `${brl(finance.plans.monthly_expected)} previstos · ${finance.current.paid_count} pagamento(s)` : "Aplicar a migração de mensalidades para ativar."}
          action={finance ? <Link href={a.finance} className="rounded text-[0.72rem] font-semibold text-purple hover:underline">Financeiro</Link> : undefined}
        />
      </section>

      <div className="grid gap-6 xl:grid-cols-[1.35fr_1fr]">
        <Card>
          <CardHeader title="Evolução dos alunos" icon={TrendingUp} description="Produções por mês e por forma, nos últimos 6 meses." />
          <MultiLine months={months} series={series} label="Produções por mês e por forma" empty="Nenhuma produção registrada nos últimos 6 meses." />
        </Card>

        <Card>
          <CardHeader title="Próximas aulas" icon={CalendarClock} description="Horário de Brasília." action={<CardLink href={routes.platform.teacher.home}>Agenda completa</CardLink>} />
          {upcoming.length === 0 ? (
            <EmptyState size="inline" title="Nenhuma aula agendada esta semana" description="As aulas aparecem aqui a partir dos horários cadastrados na ficha de cada aluno." />
          ) : (
            <ul className="space-y-2">
              {upcoming.map((i) => {
                const day = localDate(i.start);
                return (
                  <li key={`${i.studentId}-${i.key}`} className="flex items-center gap-4 rounded-tile bg-canvas px-4 py-3">
                    <span className="w-28 shrink-0">
                      <span className="block text-[0.72rem] font-bold uppercase tracking-[0.08em] text-muted">{day === today ? "Hoje" : day === addDays(today, 1) ? "Amanhã" : dayLabel(day).split(",")[0]}</span>
                      <span className="block text-[0.86rem] font-semibold text-midnight">{hourLabel(localTime(i.start))} – {hourLabel(localTime(i.end))}</span>
                    </span>
                    <span className="min-w-0 flex-1 truncate text-[0.92rem] font-semibold text-midnight">{i.studentName}</span>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
      </div>

      <section aria-label="Uso da plataforma" className="grid gap-4 sm:grid-cols-2">
        <StatCard icon={KeyRound} tone="success" label="Com acesso à plataforma" value={`${st.with_account} de ${st.total}`} hint={`${us.total} contas no total · ${us.signed_in_30d} entraram nos últimos 30 dias`} />
        <StatCard
          icon={Layers}
          label="Revisão espaçada"
          value={review ? `${int(review.active_cards)} cartões` : "Migração pendente"}
          hint={review ? `${review.students_with_cards} aluno(s) com cartões · ${review.attempts_30d} respostas em 30 dias${review.attempts_30d ? ` (${Math.round((review.good_30d / review.attempts_30d) * 100)}% lembradas)` : ""}` : "Aplicar 20261201000000_revisao_espacada.sql para ativar."}
        />
      </section>

      <Card>
        <CardHeader title="Pontos de atenção" icon={CircleAlert} description="O que precisa de uma decisão ou de um dado antes de abrir para os alunos." action={<CardLink href={a.students}>Ver alunos</CardLink>} />
        <ul className="space-y-3">
          {attention.map((item) => (
            <Check key={item.text} ok={item.ok}>
              {item.text}
            </Check>
          ))}
        </ul>
      </Card>
    </div>
  );
}

const sum = (values: number[]) => values.reduce((total, v) => total + v, 0);
