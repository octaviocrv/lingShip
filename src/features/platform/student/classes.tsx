import { CalendarDays, History } from "lucide-react";
import { Notice, EmptyState } from "@/components/feedback";
import { siteConfig } from "@/config/site";
import { cn } from "@/lib/cn";
import { dateBR } from "@/lib/format";
import { hourLabel, localTime } from "@/lib/lessons";
import type { Journey } from "@/server/repositories/journey";
import type { StudentLessons } from "@/server/repositories/lessons";
import { Card, CardHeader, CardLink, OpenCue, PageHeader } from "../components/ui";
import { NextLessonCard, OccurrenceBadges, whenText } from "../lessons/lesson-card";
import { journeyHref, sessionAnchor } from "./journey/sections";

const teacherName = siteConfig.owner.split(" ")[0];

/**
 * Minhas aulas: a próxima aula em destaque, as datas seguintes (com remarcações e cancelamentos
 * à vista) e o histórico dos encontros que já aconteceram, que vem do Meu percurso.
 */
export function MyClasses({ lessons, journey, notice }: { lessons: StudentLessons; journey: Journey | null; notice?: "sem-link" }) {
  const { now } = lessons;
  // a próxima já está no card de cima; aqui vêm as seguintes (e as canceladas, para o aluno não se confundir)
  const rest = lessons.upcoming.filter((o) => o.key !== lessons.next?.key).slice(0, 8);
  const past = [...(journey?.sessions ?? [])].reverse().slice(0, 5);

  return (
    <>
      <PageHeader title="Minhas aulas" description={`Seus encontros com a ${teacherName}: horários, link e histórico.`} />

      {notice === "sem-link" && (
        <Notice tone="info" className="mb-6" title="O link da aula ainda não foi cadastrado">
          A {teacherName} ainda vai enviar o link da sua aula. Assim que ele estiver aqui, o botão “Entrar na aula” passa a funcionar.
        </Notice>
      )}

      <NextLessonCard lessons={lessons} showAgendaLink={false} />

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="Próximas aulas" icon={CalendarDays} />
          {rest.length === 0 ? (
            <EmptyState size="inline" title="Nenhuma outra aula marcada" description={lessons.scheduled ? "As próximas datas aparecem aqui." : `Quando a ${teacherName} combinar seus horários, eles aparecem aqui.`} />
          ) : (
            <ul className="divide-y divide-hairline">
              {rest.map((o) => (
                <li key={o.key} className="flex flex-wrap items-center gap-x-3 gap-y-1.5 py-3 first:pt-0 last:pb-0">
                  <span className={cn("min-w-0 flex-1 text-[0.9rem] font-semibold text-midnight", o.kind === "cancelled" && "text-muted line-through")}>{whenText(o.start, now)}</span>
                  <span className="text-[0.76rem] text-muted">
                    {hourLabel(localTime(o.start))} às {hourLabel(localTime(o.end))}
                  </span>
                  <span className="flex gap-1.5">
                    <OccurrenceBadges occurrence={o} now={now} />
                  </span>
                  {o.note && <p className="w-full whitespace-pre-line text-sm text-muted">{o.note}</p>}
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card>
          <CardHeader title="Encontros anteriores" icon={History} action={past.length > 0 ? <CardLink href={journeyHref("encontros")}>Ver todos</CardLink> : undefined} />
          {past.length === 0 ? (
            <EmptyState size="inline" title="Nada por aqui ainda" description="Os encontros que a Vanessa publicar aparecem aqui, com o que você fez." />
          ) : (
            <ul className="divide-y divide-hairline">
              {past.map((s) => (
                <li key={s.id} className="py-3 first:pt-0 last:pb-0">
                  <a href={journeyHref("encontros", {}, sessionAnchor(s.heldOn))} className="group flex items-center justify-between gap-3">
                    <span className="min-w-0">
                      <span className="block text-[0.74rem] font-semibold text-purple">{dateBR(s.heldOn)}</span>
                      <span className="block text-[0.9rem] font-semibold text-midnight group-hover:text-purple">{s.title ?? "Encontro"}</span>
                    </span>
                    <OpenCue label="Abrir" />
                  </a>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </>
  );
}
