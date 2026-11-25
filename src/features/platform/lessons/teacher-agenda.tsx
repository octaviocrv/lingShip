import Link from "next/link";
import { CalendarDays, Plus } from "lucide-react";
import { EmptyState } from "@/components/feedback";
import { routes } from "@/config/routes";
import { cn } from "@/lib/cn";
import { addDays, dayLabel, hourLabel, localDate, localTime } from "@/lib/lessons";
import type { AgendaItem } from "@/server/repositories/lessons";
import { BtnLink, Card, CardHeader, DetailsLink } from "../components/ui";
import { JoinButton, OccurrenceBadges } from "./lesson-card";

/** "Hoje", "Amanhã" ou "Quinta-feira, 26 de novembro". */
function heading(date: string, today: string) {
  return date === today ? "Hoje" : date === addDays(today, 1) ? "Amanhã" : dayLabel(date);
}

/**
 * Agenda da professora: as aulas de todos os alunos nos próximos 7 dias, por dia, com o botão
 * de entrar. Vem dos mesmos horários cadastrados na ficha de cada aluno (nada é digitado duas vezes).
 */
export function TeacherAgenda({ items, now }: { items: AgendaItem[]; now: number }) {
  const today = localDate(now);
  const days = [...new Set(items.map((i) => localDate(i.start)))];

  return (
    <Card>
      <CardHeader title="Agenda dos próximos 7 dias" icon={CalendarDays} description="Aulas particulares no horário de Brasília."
        action={<BtnLink href={routes.platform.teacher.schedule()} replace scroll={false}><Plus aria-hidden />Agendar aula</BtnLink>} />
      {days.length === 0 ? (
        <EmptyState size="inline" title="Nenhuma aula nos próximos 7 dias" description="Use Agendar aula para escolher o aluno e marcar uma data ou um horário recorrente." />
      ) : (
        <div className="space-y-5">
          {days.map((day) => (
            <section key={day} aria-label={heading(day, today)}>
              <h3 className={cn("mb-2 text-[0.78rem] font-bold uppercase tracking-[0.1em]", day === today ? "text-orange-deep" : "text-muted")}>{heading(day, today)}</h3>
              <ul className="space-y-2">
                {items
                  .filter((i) => localDate(i.start) === day)
                  .map((i) => (
                    <li key={`${i.studentId}-${i.key}`} className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-tile bg-canvas px-4 py-3">
                      <span className="w-24 shrink-0 text-[0.86rem] font-semibold text-midnight">
                        {hourLabel(localTime(i.start))} – {hourLabel(localTime(i.end))}
                      </span>
                      <span className="min-w-0 flex-1">
                        <Link href={routes.platform.teacher.schedule(i.studentId)} replace scroll={false} className={cn("block truncate text-[0.92rem] font-semibold hover:text-purple", i.kind === "cancelled" ? "text-muted line-through" : "text-midnight")}>
                          {i.studentName}
                        </Link>
                      </span>
                      <span className="flex gap-1.5">
                        <OccurrenceBadges occurrence={i} now={now} />
                      </span>
                      <DetailsLink label="Detalhes" href={routes.platform.teacher.schedule(i.studentId)} replace scroll={false} aria-haspopup="dialog" aria-label={`Ver detalhes das aulas de ${i.studentName}`} />
                      {i.kind !== "cancelled" &&
                        (i.joinHref ? (
                          <JoinButton href={i.joinHref} size="sm" label="Entrar" />
                        ) : (
                          <Link href={routes.platform.teacher.schedule(i.studentId, "link")} replace scroll={false} className="text-[0.78rem] font-semibold text-purple hover:text-purple-deep">
                            Cadastrar link
                          </Link>
                        ))}
                    </li>
                  ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </Card>
  );
}
