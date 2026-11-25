import { BookOpen, FileClock, Users } from "lucide-react";
import { routes } from "@/config/routes";
import type { AgendaItem } from "@/server/repositories/lessons";
import { TeacherAgenda } from "../lessons/teacher-agenda";
import { Card, CardHeader, CardLink, IconTile, PageHeader } from "../components/ui";

type LearningOverview = { activeStudents: number; totalStudents: number; pendingPublication: number };

/** Painel da professora: exclusivamente acompanhamento e operação pedagógica. */
export function TeacherOverview({ live, agenda }: { live: LearningOverview; agenda: { now: number; items: AgendaItem[] } }) {
  return (
    <div className="space-y-6">
      <PageHeader title="Visão pedagógica" description="Acompanhamento dos alunos, conteúdos, aulas e publicações. Vendas, valores e acessos ficam na Administração Técnica." />
      <TeacherAgenda items={agenda.items} now={agenda.now} />
      <div className="grid gap-4 sm:grid-cols-3">
        <Metric icon={Users} tone="purple" label="Alunos ativos" value={live.activeStudents} hint={`${live.totalStudents} cadastrados no total.`} />
        <Metric icon={FileClock} tone="orange" label="Itens para publicar" value={live.pendingPublication} hint="Encontros e produções em rascunho." />
        <Metric icon={BookOpen} tone="success" label="Próximo passo" value="Alunos" hint="Abra uma ficha para acompanhar a evolução individual." />
      </div>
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

function Metric({ icon: Icon, tone, label, value, hint }: { icon: typeof Users; tone: "purple" | "orange" | "success"; label: string; value: number | string; hint: string }) {
  return (
    <Card as="div" className="lg:p-5">
      <div className="flex items-center gap-3.5">
        <IconTile icon={Icon} tone={tone} />
        <div><p className="text-[0.8rem] text-muted">{label}</p><p className="text-[1.45rem] font-semibold text-midnight">{value}</p></div>
      </div>
      <p className="mt-3 text-[0.76rem] text-muted">{hint}</p>
    </Card>
  );
}
