import Link from "next/link";
import { ClipboardCheck, FileClock, Users } from "lucide-react";
import { routes } from "@/config/routes";
import type { PendingReview } from "@/server/repositories/contents";
import type { AgendaItem } from "@/server/repositories/lessons";
import { TeacherAgenda } from "../lessons/teacher-agenda";
import { dayTimeBR } from "@/lib/format";
import { btnClass, Card, CardHeader, CardLink, PageHeader, StatCard } from "../components/ui";

type LearningOverview = { activeStudents: number; totalStudents: number; pendingPublication: number };

/** Painel da professora: exclusivamente acompanhamento e operação pedagógica. */
export function TeacherOverview({ live, agenda, reviews }: { live: LearningOverview; agenda: { now: number; items: AgendaItem[] }; reviews: { total: number; items: PendingReview[] } }) {
  return (
    <div className="space-y-6">
      <PageHeader title="Visão pedagógica" description="Acompanhamento dos alunos, conteúdos, aulas e publicações." />
      <TeacherAgenda items={agenda.items} now={agenda.now} />
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard icon={Users} tone="purple" label="Alunos ativos" value={live.activeStudents} hint={`${live.totalStudents} cadastrados no total.`} />
        <StatCard icon={FileClock} tone="orange" label="Itens para publicar" value={live.pendingPublication} hint="Encontros e produções em rascunho." />
        <StatCard icon={ClipboardCheck} tone="success" label="Entregas para corrigir" value={reviews.total} hint={reviews.total ? "Atividades enviadas que esperam sua devolutiva." : "Nenhuma entrega esperando devolutiva."} />
      </div>
      {reviews.items.length > 0 && (
        <Card>
          <CardHeader title="Entregas esperando devolutiva" description="As mais antigas primeiro. Abra a atividade para ler a entrega e deixar o retorno." />
          <ul className="divide-y divide-hairline">
            {reviews.items.map((r) => (
              <li key={r.id}>
                <Link href={routes.platform.teacher.content("activity", r.assignmentId)} className="flex flex-wrap items-baseline justify-between gap-2 rounded-md py-3 transition-colors hover:bg-surface/60">
                  <span className="text-[0.9rem] text-ink">
                    <span className="font-semibold text-midnight">{r.studentName}</span> · {r.assignmentTitle}
                  </span>
                  <span className="text-[0.76rem] text-muted">Enviada em {dayTimeBR(r.submittedAt)}</span>
                  <span aria-hidden className={btnClass("soft", "sm")}><ClipboardCheck />Corrigir</span>
                </Link>
              </li>
            ))}
          </ul>
          {reviews.total > reviews.items.length && <p className="mt-3 text-[0.78rem] text-muted">E mais {reviews.total - reviews.items.length} entrega(s). Veja cada atividade em Conteúdos.</p>}
        </Card>
      )}
      <Card>
        <CardHeader title="Trabalho pedagógico" description="Use estas áreas para acompanhar cada aluno e preparar o que ele vai estudar." />
        <div className="grid gap-3 sm:grid-cols-3">
          <CardLink href={routes.platform.teacher.students}>Alunos e evolução</CardLink>
          <CardLink href={routes.platform.teacher.contents}>Conteúdos e materiais</CardLink>
          <CardLink href={routes.platform.teacher.courses}>Cursos e aulas</CardLink>
        </div>
      </Card>
    </div>
  );
}
