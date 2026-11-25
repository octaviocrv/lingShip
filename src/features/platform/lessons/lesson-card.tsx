import { ExternalLink, Video } from "lucide-react";
import { routes } from "@/config/routes";
import { siteConfig } from "@/config/site";
import { dayLabel, hourLabel, isHappeningNow, localTime, whenLabel, type Occurrence } from "@/lib/lessons";
import type { StudentLessons } from "@/server/repositories/lessons";
import { BtnLink, Card, CardLink, IconTile, Pill } from "../components/ui";

const teacherName = siteConfig.owner.split(" ")[0];

/** Botão que abre a aula (Meet) em outra aba, passando pelo endereço /aula/<aluno>. */
export function JoinButton({ href, size = "md", label = "Entrar na aula" }: { href: string; size?: "sm" | "md"; label?: string }) {
  return (
    <BtnLink href={href} target="_blank" rel="noopener noreferrer" size={size}>
      {label}
      <ExternalLink aria-hidden />
    </BtnLink>
  );
}

/** "Hoje · 18h", "Amanhã · 18h" ou "Quarta-feira, 25 de novembro · 18h". */
export function whenText(startIso: string, now: number) {
  const w = whenLabel(startIso, now);
  return `${w.relative === "hoje" ? "Hoje" : w.relative === "amanha" ? "Amanhã" : w.day} · ${w.time}`;
}

/** Selos de estado de uma aula (remarcada, extra, cancelada, agora). */
export function OccurrenceBadges({ occurrence, now }: { occurrence: Occurrence; now: number }) {
  return (
    <>
      {isHappeningNow(occurrence, now) && occurrence.kind !== "cancelled" && <Pill tone="success">Acontecendo agora</Pill>}
      {occurrence.kind === "moved" && <Pill tone="warning">Remarcada</Pill>}
      {occurrence.kind === "extra" && <Pill tone="purple">Aula extra</Pill>}
      {occurrence.kind === "cancelled" && <Pill tone="neutral">Cancelada</Pill>}
      {occurrence.kind === "cancelled" && occurrence.charged && <Pill tone="warning">Cobrada (menos de 24h)</Pill>}
    </>
  );
}

/**
 * Próxima aula do aluno, com data, horário e botão de entrada. Na home some quando o aluno não
 * tem aulas cadastradas (`hideWhenEmpty`); em Minhas aulas explica o que fazer.
 */
export function NextLessonCard({ lessons, hideWhenEmpty = false, showAgendaLink = true }: { lessons: StudentLessons; hideWhenEmpty?: boolean; showAgendaLink?: boolean }) {
  if (!lessons.scheduled && hideWhenEmpty) return null;
  const { next, now } = lessons;

  return (
    <Card className="mb-6">
      <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-start gap-4">
          <IconTile icon={Video} tone="orange" size="lg" />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <Pill tone="orange">Próxima aula</Pill>
              {next && <OccurrenceBadges occurrence={next} now={now} />}
            </div>
            <h2 id="proxima-aula" className="mt-2 font-serif text-[1.3rem] font-semibold leading-snug text-midnight">
              Aula particular com {teacherName}
            </h2>
            {next ? (
              <>
                <p className="mt-1 text-[0.98rem] font-semibold text-ink">{whenText(next.start, now)}</p>
                {next.kind === "moved" && next.originalDate && <p className="mt-0.5 text-[0.8rem] text-muted">Era {dayLabel(next.originalDate)}.</p>}
                {next.note && <p className="mt-0.5 text-[0.8rem] text-muted">{next.note}</p>}
                <p className="mt-1.5 inline-flex items-center gap-1.5 text-[0.82rem] text-muted">
                  <Video aria-hidden className="size-3.5" />
                  Google Meet · {hourLabel(localTime(next.start))} às {hourLabel(localTime(next.end))}
                </p>
              </>
            ) : (
              <p className="mt-1 max-w-md text-[0.92rem] leading-relaxed text-muted">
                {lessons.scheduled ? "Não há aulas marcadas nos próximos dias." : `A ${teacherName} ainda vai combinar o horário das suas aulas.`}
              </p>
            )}
          </div>
        </div>

        <div className="flex shrink-0 flex-col gap-2.5 sm:items-end">
          {next && lessons.joinHref && (
            <div className="[&>a]:w-full sm:[&>a]:w-auto">
              <JoinButton href={lessons.joinHref} />
            </div>
          )}
          {next && !lessons.joinHref && <p className="max-w-56 text-[0.8rem] leading-snug text-muted sm:text-right">A {teacherName} ainda vai enviar o link da aula.</p>}
          {showAgendaLink && <CardLink href={routes.platform.student.classes}>Ver minha agenda</CardLink>}
        </div>
      </div>
    </Card>
  );
}
