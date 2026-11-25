import Link from "next/link";
import { ArrowRight, BookOpen, CalendarDays, Camera, Sparkles } from "lucide-react";
import { routes } from "@/config/routes";
import { dateBR } from "@/lib/format";
import type { Journey } from "@/server/repositories/journey";
import type { StudentLessons } from "@/server/repositories/lessons";
import type { ContentItem } from "@/domain/types";
import { NextLessonCard } from "../lessons/lesson-card";
import { StudyNow } from "./study-now";
import { BtnLink, Card, CardHeader, CardLink, PageHeader, Pill } from "../components/ui";
import { durationLabel, formOf, referenceThreads, splitRevisions } from "./journey/insights";
import { PhotoGallery } from "./journey/photo-gallery";
import { journeyHref, sessionAnchor, VoiceQuote } from "./journey/sections";

/**
 * Início do aluno com dados reais. Abre pela história dele (caminho, voz, último encontro,
 * leitura em andamento, momento recente, caderno), não por uma lista de registros.
 * Só mostra blocos que têm dado por trás.
 */
export function StudentHomeLive({ name, journey, lessons, activities = [], materials = [], reviewDue = 0 }: { name: string; journey: Journey | null; lessons: StudentLessons; activities?: ContentItem[]; materials?: ContentItem[]; reviewDue?: number }) {
  const firstName = journey?.firstName ?? name.split(" ")[0];

  if (!journey) {
    return (
      <>
        <PageHeader title={`Olá, ${firstName}.`} description="Seu espaço de estudo na LingShip." />
        <Card>
          <p className="max-w-xl text-[0.92rem] leading-relaxed text-muted">
            Seu acesso ainda não está ligado ao seu cadastro. Fale com a Vanessa para concluir a configuração.
          </p>
        </Card>
      </>
    );
  }

  const { originals } = splitRevisions(journey.productions);
  const last = journey.sessions.at(-1);
  const lastOriginals = last?.productions.filter((p) => !p.revisionOf) ?? [];
  const voice = [...journey.milestones].reverse().find((m) => m.quote);
  const recentMoment = journey.milestones.at(-1);
  const reading = referenceThreads(journey.references, originals, journey.media).find((t) => t.reference.kind === "book" && t.items.length > 1);
  const readingLast = reading?.items.at(-1);
  const forms = new Set(originals.map(formOf)).size + (journey.media.length ? 1 : 0);
  const recentPhotos = journey.media.slice(-4);

  return (
    <>
      <PageHeader
        title={`Olá, ${firstName}.`}
        description={journey.startedOn ? `Seu percurso na LingShip começou em ${dateBR(journey.startedOn)}.` : "Seu espaço de estudo na LingShip."}
      />

      <NextLessonCard lessons={lessons} hideWhenEmpty />

      <StudyNow activities={activities} materials={materials} now={lessons.now} reviewDue={reviewDue} />

      <section className="grid gap-6 lg:grid-cols-[1.35fr_1fr]">
        <Card className="relative overflow-hidden bg-midnight text-snow">
          <span aria-hidden className="absolute -right-12 -top-16 size-64 rounded-full bg-orange/20 blur-2xl" />
          <div className="relative">
            <Pill tone="solid">Seu caminho até aqui</Pill>
            {journey.startedOn && journey.lastSessionOn ? (
              <p className="mt-4 max-w-xl font-serif text-[clamp(1.35rem,1.1rem+.9vw,1.75rem)] font-semibold leading-tight text-snow">
                {durationLabel(journey.startedOn, journey.lastSessionOn)}, {journey.sessions.length} encontros e {originals.length} produções
                suas em {forms} formas diferentes.
              </p>
            ) : (
              <p className="mt-4 max-w-xl text-[0.95rem] leading-relaxed text-snow/80">Os encontros aparecem aqui conforme a Vanessa for publicando.</p>
            )}
            <p className="mt-3 max-w-xl text-[0.88rem] leading-relaxed text-snow/70">
              Tudo do jeito que você produziu: falas, textos, recontos, cartas à mão e as versões revisadas ao lado.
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
        ) : (
          recentMoment && <MomentCard moment={recentMoment} />
        )}
      </section>

      <section className="mt-6 grid gap-6 md:grid-cols-2 xl:grid-cols-3">
        {last && (
          <Card>
            <CardHeader
              title="Último encontro"
              icon={CalendarDays}
              action={<CardLink href={journeyHref("encontros", {}, sessionAnchor(last.heldOn))}>Abrir</CardLink>}
            />
            <p className="text-[0.76rem] font-semibold text-purple">{dateBR(last.heldOn)}</p>
            <h3 className="mt-0.5 font-serif text-[1.12rem] font-semibold leading-snug text-midnight">{last.title ?? "Encontro"}</h3>
            {lastOriginals.length > 0 && (
              <>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {[...new Set(lastOriginals.map(formOf))].map((f) => (
                    <Pill key={f}>{f}</Pill>
                  ))}
                </div>
                <p className="mt-3 line-clamp-4 text-[0.86rem] leading-relaxed text-ink">{lastOriginals[0].content}</p>
              </>
            )}
            {last.media.length > 0 && (
              <div className="mt-4">
                <PhotoGallery photos={last.media} variant="strip" showDate={false} />
              </div>
            )}
          </Card>
        )}

        {reading && readingLast && (
          <Card>
            <CardHeader title="A leitura do ano" icon={BookOpen} action={<CardLink href={journeyHref("leituras")}>Ver o fio</CardLink>} />
            <h3 className="font-serif text-[1.12rem] font-semibold leading-snug text-midnight">{reading.reference.title}</h3>
            {reading.reference.creator && <p className="text-[0.8rem] text-muted">{reading.reference.creator}</p>}
            <p className="mt-2 text-[0.8rem] text-muted">
              {reading.items.length} registros{reading.first ? ` desde ${dateBR(reading.first)}` : ""}
            </p>
            <div className="mt-4 rounded-tile bg-canvas/70 p-3.5">
              <p className="text-[0.72rem] font-semibold text-purple">Último registro · {dateBR(readingLast.date)}</p>
              <p className="mt-1 line-clamp-4 text-[0.84rem] leading-relaxed text-ink">
                {readingLast.type === "production" ? readingLast.production.content : readingLast.media.caption}
              </p>
            </div>
          </Card>
        )}

        {recentMoment && (voice?.quote ? <MomentCard moment={recentMoment} /> : null)}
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

function MomentCard({ moment }: { moment: Journey["milestones"][number] }) {
  return (
    <Card>
      <CardHeader title="Um momento recente" icon={Sparkles} action={<CardLink href={journeyHref("visao")}>Todos</CardLink>} />
      <p className="text-[0.76rem] font-semibold text-purple">{dateBR(moment.occurredOn)}</p>
      <h3 className="mt-0.5 font-serif text-[1.12rem] font-semibold leading-snug text-midnight">{moment.title}</h3>
      {moment.body && <p className="mt-2 text-[0.86rem] leading-relaxed text-ink">{moment.body}</p>}
      <Link
        href={journeyHref("encontros", {}, sessionAnchor(moment.occurredOn))}
        className="mt-3 inline-flex items-center gap-1 text-[0.8rem] font-semibold text-purple hover:text-purple-deep"
      >
        Ver o encontro
        <ArrowRight aria-hidden className="size-3.5" />
      </Link>
    </Card>
  );
}
