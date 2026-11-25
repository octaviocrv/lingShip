import Link from "next/link";
import {
  BookOpenCheck,
  CalendarClock,
  CalendarDays,
  CircleAlert,
  KeyRound,
  Layers,
  TrendingUp,
  Users,
} from "lucide-react";
import { EmptyState } from "@/components/feedback";
import { routes } from "@/config/routes";
import { monthName } from "@/lib/billing";
import { brl, dateTimeBR, int, monthLabel } from "@/lib/format";
import { addDays, dayLabel, hourLabel, localDate, localTime } from "@/lib/lessons";
import type { AdminOverview, AdminReviewUsage, ActivityTrend } from "@/server/repositories/admin";
import type { AgendaItem } from "@/server/repositories/lessons";
import { Card, CardHeader, CardLink, PageHeader, StatCard } from "../components/ui";
import { MultiLine } from "../student/journey/viz";
import { Check } from "./ui";

const a = routes.platform.admin;

export type OverviewLive = {
  finance: { month: string; expected: number | null; received: number } | null;
  canManageFinance: boolean;
  agenda: { now: number; items: AgendaItem[] };
  pendingReviews: number;
  
  trend: ActivityTrend;
};

/** Dashboard geral: números do dia, evolução dos alunos e agenda; pontos de atenção no fim. */
export function AdminOverviewView({ data, review = null, live }: { data: AdminOverview; review?: AdminReviewUsage | null; live: OverviewLive }) {
  const { students: st, users: us } = data;
  const { agenda, trend } = live;

  const today = localDate(agenda.now);
  const happening = agenda.items.filter((i) => i.kind !== "cancelled");
  const todayCount = happening.filter((i) => localDate(i.start) === today).length;
  const upcoming = happening.filter((i) => new Date(i.end).getTime() >= agenda.now).slice(0, 6);

  const months = trend.months.map((key) => ({ key, label: monthLabel(key) }));
  const series = [
    { id: "lessons", label: "Aulas realizadas", color: "#6d3fc0", values: trend.lessons },
    { id: "submissions", label: "Entregas de atividades", color: "#eb6834", values: trend.submissions },
  ];

  const attention = [
    { ok: st.without_email === 0, text: `${st.without_email} de ${st.total} alunos sem e-mail cadastrado (necessário para criar o acesso).` },
    { ok: st.without_surname === 0, text: `${st.without_surname} alunos só com o primeiro nome (falta o sobrenome).` },
    { ok: st.without_goal === 0, text: `${st.without_goal} alunos sem objetivo registrado.` },
    { ok: data.consents.minors_without === 0, text: `${data.consents.minors_without} menores de idade sem consentimento do responsável registrado.` },
  ];

  return (
    <div className="space-y-6">
      <PageHeader title="Métricas" description="Administração da LingShip" eyebrow={`Atualizado em ${dateTimeBR(data.generated_at)}`} actions={live.canManageFinance && <CardLink href={a.finance}>Inteligência financeira para a Vanessa</CardLink>} />

      {live.finance && <Card>
        <CardHeader title="Resumo financeiro" description={monthName(live.finance.month)} />
        <dl className="grid gap-4 sm:grid-cols-2">
          <div><dt className="text-sm text-muted">Previsto no mês</dt><dd className="text-xl font-semibold tabular-nums text-midnight">{live.finance.expected === null ? "A conferir" : brl(live.finance.expected)}</dd></div>
          <div><dt className="text-sm text-muted">Recebido no mês</dt><dd className="text-xl font-semibold tabular-nums text-midnight">{brl(live.finance.received)}</dd></div>
        </dl>
      </Card>}
      <section aria-label="Resumo" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-5">
        <StatCard icon={Users} label="Alunos ativos" value={int(st.active)} hint={`${st.total} cadastrados · ${st.paused} pausados`} action={<Link href={a.students} className="rounded text-[0.72rem] font-semibold text-purple hover:underline">Ver cadastros</Link>} />
        <StatCard icon={CalendarDays} tone="success" label="Aulas hoje" value={int(todayCount)} hint={`${happening.length} aula(s) nos próximos 7 dias`} />
        <StatCard icon={BookOpenCheck} tone="orange" label="Tarefas pendentes" value={int(live.pendingReviews)} hint={live.pendingReviews ? "Entregas esperando devolutiva da professora." : "Nenhuma entrega esperando devolutiva."} />
        <StatCard icon={KeyRound} tone="success" label="Com acesso à plataforma" value={`${st.with_account} de ${st.total}`} hint={`${us.total} contas no total · ${us.signed_in_30d} entraram nos últimos 30 dias`} />
        <StatCard
          icon={Layers}
          label="Revisão espaçada"
          value={review ? `${int(review.active_cards)} cartões` : "Migração pendente"}
          hint={review ? `${review.students_with_cards} aluno(s) com cartões · ${review.attempts_30d} respostas em 30 dias${review.attempts_30d ? ` (${Math.round((review.good_30d / review.attempts_30d) * 100)}% lembradas)` : ""}` : "Aplicar 20261201000000_revisao_espacada.sql para ativar."}
        />
      </section>

      <div className="grid gap-6 xl:grid-cols-[1.35fr_1fr]">
        <Card>
          <CardHeader title="Evolução dos alunos" icon={TrendingUp} description="Frequência nas aulas e entregas de atividades, mês a mês, nos últimos 6 meses." />
          <MultiLine months={months} series={series} label="Aulas realizadas e entregas por mês" empty="Nenhuma aula ou entrega registrada nos últimos 6 meses." />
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

      <Card>
        <CardHeader title="Pontos de atenção" icon={CircleAlert} description="O que precisa de uma decisão ou de um dado antes de abrir para os alunos." action={<CardLink href={a.students}>Ver cadastros</CardLink>} />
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
