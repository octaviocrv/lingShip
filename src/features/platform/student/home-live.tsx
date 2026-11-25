import Link from "next/link";
import { ArrowRight, Bell, CalendarDays, Camera, ClipboardList, NotebookPen } from "lucide-react";
import { routes } from "@/config/routes";
import { dateBR } from "@/lib/format";
import { contractPolicy } from "@/config/contract-policy";
import { hourLabel, localDate, localTime } from "@/lib/lessons";
import type { Journey } from "@/server/repositories/journey";
import type { StudentLessons } from "@/server/repositories/lessons";
import type { ContentItem } from "@/domain/types";
import { whenText } from "../lessons/lesson-card";
import type { PlanTier } from "@/config/plan-tiers";
import { BtnLink, Card, CardHeader, CardLink, PageHeader, Pill } from "../components/ui";
import { TierBadge } from "../components/tier-badge";
import { durationLabel, formOf, splitRevisions } from "./journey/insights";
import { PhotoGallery } from "./journey/photo-gallery";
import { journeyHref, VoiceQuote } from "./journey/sections";

/**
 * Início do aluno com dados reais. Abre pela história dele (caminho, voz, último encontro,
 * leitura em andamento, momento recente, caderno), não por uma lista de registros.
 * Só mostra blocos que têm dado por trás.
 */
export function StudentHomeLive({ name, journey, lessons, activities = [], tier = null }: { name: string; journey: Journey | null; lessons: StudentLessons; activities?: ContentItem[]; tier?: PlanTier | null }) {
  const firstName = journey?.firstName ?? name.split(" ")[0];

  if (!journey) {
    return (
      <>
        <PageHeader title={`Olá, ${firstName}.`} description="Seu espaço de estudo na LingShip." />
        <Card>
          <p className="max-w-xl text-[0.92rem] leading-relaxed text-muted">
            Seu acesso ainda não está ligado ao seu cadastro. Fale com a Vanessa para ela terminar a configuração.
          </p>
        </Card>
      </>
    );
  }

  const { originals } = splitRevisions(journey.productions);
  const voice = [...journey.milestones].reverse().find((m) => m.quote);
  const forms = new Set(originals.map(formOf)).size + (journey.media.length ? 1 : 0);
  const recentPhotos = journey.media.slice(-4);

  return (
    <>
      <PageHeader
        title={`Olá, ${firstName}!`}
        description="Veja um resumo das suas atividades."
        below={tier ? <TierBadge tier={tier} studentName={name} href={`${routes.platform.student.settings}#planos`} /> : undefined}
      />

      <HomeNotices lessons={lessons} activities={activities} />

      <HomeSummary lessons={lessons} activities={activities} />

      <section className="grid gap-6 lg:grid-cols-[1.35fr_1fr]">
        <Card className="relative overflow-hidden bg-midnight text-snow">
          <span aria-hidden className="absolute -right-12 -top-16 size-64 rounded-full bg-orange/20 blur-2xl" />
          <div className="relative">
            <Pill tone="solid">Seu caminho até aqui</Pill>
            {journey.startedOn && journey.lastSessionOn ? (
              <p className="mt-4 max-w-xl font-serif text-[clamp(1.35rem,1.1rem+.9vw,1.75rem)] font-semibold leading-tight text-snow">
                {durationLabel(journey.startedOn, journey.lastSessionOn)}, {journey.sessions.length} encontros e {originals.length} práticas
                suas em {forms} tipos diferentes.
              </p>
            ) : (
              <p className="mt-4 max-w-xl text-[0.95rem] leading-relaxed text-snow/80">Os encontros aparecem aqui conforme a Vanessa for publicando.</p>
            )}
            <p className="mt-3 max-w-xl text-[0.88rem] leading-relaxed text-snow/70">
              Tudo do jeito que você fez: falas, textos, recontos, cartas à mão e as versões revisadas ao lado.
            </p>
            <div className="mt-6">
              <BtnLink href={routes.platform.student.journey} variant="primary">
                Ver meu percurso
                <ArrowRight aria-hidden />
              </BtnLink>
            </div>
          </div>
        </Card>

        {voice?.quote ? (
          <Card className="flex flex-col justify-between bg-surface text-midnight">
            <VoiceQuote quote={voice.quote} date={voice.occurredOn} />
            <p className="mt-4 text-[0.8rem] text-muted">{voice.title}</p>
          </Card>
        ) : null}
      </section>

      {recentPhotos.length > 0 && (
        <Card className="mt-6">
          <CardHeader
            title="Do seu caderno"
            icon={Camera}
            description="As páginas mais recentes que você escreveu à mão."
            action={<CardLink href={journeyHref("caderno")}>Ver todas ({journey.media.length})</CardLink>}
          />
          <PhotoGallery photos={recentPhotos} />
        </Card>
      )}
    </>
  );
}

/** Avisos e homework, no topo do início. Os avisos vêm das regras do contrato e do recesso cadastrado pela professora. */
function HomeNotices({ lessons, activities }: { lessons: StudentLessons; activities: ContentItem[] }) {
  const homework = activities.filter((a) => !a.submission).sort((a, b) => (a.dueOn ?? "9999").localeCompare(b.dueOn ?? "9999"));
  const today = localDate(lessons.now);
  const soon = localDate(lessons.now + 60 * 86_400_000);
  const recess = [...lessons.recess].sort((a, b) => a.startsOn.localeCompare(b.startsOn)).find((r) => r.endsOn >= today && r.startsOn <= soon);
  const notices = [
    `Precisa cancelar uma aula? Avise com pelo menos ${contractPolicy.cancelNoticeHours} horas para ter reposição.`,
    "Cada aula pode ser remarcada uma vez, dentro do mesmo mês.",
    `A mensalidade vence todo dia ${String(contractPolicy.dueDay).padStart(2, "0")}.`,
  ];
  return (
    <section aria-label="Avisos e homework" className="mb-6 grid gap-6 md:grid-cols-2">
      <Card>
        <CardHeader title="Avisos" icon={Bell} />
        {recess && (
          <p className="mb-3 rounded-tile bg-orange/10 p-3 text-[0.86rem] leading-relaxed text-ink">
            <span className="font-semibold text-midnight">Recesso da Vanessa: {dateBR(recess.startsOn)} a {dateBR(recess.endsOn)}.</span> As aulas desse período não se perdem:
            combine com ela para remarcar.
          </p>
        )}
        <ul className="space-y-2">
          {notices.map((n) => (
            <li key={n} className="flex gap-2.5 text-[0.86rem] leading-relaxed text-ink">
              <span aria-hidden className="mt-2 size-1.5 shrink-0 rounded-full bg-orange" />
              {n}
            </li>
          ))}
        </ul>
      </Card>
      <Card>
        <CardHeader title="Homework" icon={NotebookPen} action={homework.length > 0 ? <CardLink href={routes.platform.student.tasks}>Ver todos</CardLink> : undefined} />
        {homework.length === 0 ? (
          <p className="text-[0.88rem] leading-relaxed text-muted">Nada pendente. Quando a professora mandar uma folha ou um trecho para ler, ele aparece aqui.</p>
        ) : (
          <ul className="divide-y divide-hairline">
            {homework.slice(0, 3).map((a) => (
              <li key={a.id} className="py-2.5 first:pt-0 last:pb-0">
                <Link href={routes.platform.student.task(a.id)} className="block text-[0.9rem] font-semibold text-midnight hover:text-purple">
                  {a.title}
                </Link>
                <p className="text-[0.76rem] text-muted">{a.dueOn ? `Até ${dateBR(a.dueOn)}` : "Sem prazo"}</p>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </section>
  );
}

/** Resumo do topo: as próximas aulas e as tarefas pendentes. */
function HomeSummary({ lessons, activities }: { lessons: StudentLessons; activities: ContentItem[] }) {
  const nextLessons = lessons.upcoming.filter((o) => o.kind !== "cancelled");
  const pending = activities.filter((a) => !a.submission).sort((a, b) => (a.dueOn ?? "9999").localeCompare(b.dueOn ?? "9999"));

  return (
    <section aria-label="Resumo" className="mb-6">
      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader title="Próximas aulas" icon={CalendarDays} action={<CardLink href={routes.platform.student.classes}>Ver todas</CardLink>} />
          {nextLessons.length === 0 ? (
            <p className="text-[0.88rem] text-muted">Nenhuma aula agendada</p>
          ) : (
            <ul className="divide-y divide-hairline">
              {nextLessons.slice(0, 3).map((o) => (
                <li key={o.key} className="py-2.5 first:pt-0 last:pb-0">
                  <p className="text-[0.9rem] font-semibold text-midnight">{whenText(o.start, lessons.now)}</p>
                  <p className="text-[0.76rem] text-muted">
                    {hourLabel(localTime(o.start))} às {hourLabel(localTime(o.end))}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card>
          <CardHeader title="Tarefas pendentes" icon={ClipboardList} action={<CardLink href={routes.platform.student.tasks}>Ver todas</CardLink>} />
          {pending.length === 0 ? (
            <p className="text-[0.88rem] text-muted">Nenhuma tarefa pendente</p>
          ) : (
            <ul className="divide-y divide-hairline">
              {pending.slice(0, 3).map((a) => (
                <li key={a.id} className="py-2.5 first:pt-0 last:pb-0">
                  <Link href={routes.platform.student.task(a.id)} className="block text-[0.9rem] font-semibold text-midnight hover:text-purple">
                    {a.title}
                  </Link>
                  <p className="text-[0.76rem] text-muted">{a.dueOn ? `Até ${dateBR(a.dueOn)}` : "Sem prazo"}</p>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </section>
  );
}
