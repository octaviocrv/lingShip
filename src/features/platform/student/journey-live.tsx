import Link from "next/link";
import {
  BookOpen,
  CalendarDays,
  Camera,
  GitCompareArrows,
  Layers,
  MessageSquareText,
  PenLine,
  Route,
  Sparkles,
  Tags,
  type LucideIcon,
} from "lucide-react";
import { EmptyState } from "@/components/feedback";
import { messages } from "@/config/messages";
import { dateBR } from "@/lib/format";
import { cn } from "@/lib/cn";
import type { Journey } from "@/server/repositories/journey";
import { Card, CardHeader, PageHeader, Pill } from "../components/ui";
import { ProductionForm } from "./production-form";
import { Comparison, type ComparableItem } from "./journey/comparison";
import {
  durationLabel,
  formOf,
  monthsBetween,
  referenceThreads,
  repertoire,
  splitRevisions,
  suggestedComparison,
  themes as themesOf,
  wordCount,
} from "./journey/insights";
import { PhotoGallery } from "./journey/photo-gallery";
import { ProductionCard } from "./journey/production-card";
import {
  journeyHref,
  MilestoneTimeline,
  ReferenceThreads,
  RepertoireMap,
  SessionTimeline,
  ThemeCloud,
  VoiceQuote,
  type JourneyView,
} from "./journey/sections";

const views: { id: JourneyView; label: string; icon: LucideIcon }[] = [
  { id: "visao", label: "Visão geral", icon: Route },
  { id: "encontros", label: "Encontros", icon: CalendarDays },
  { id: "producoes", label: "Produções", icon: MessageSquareText },
  { id: "caderno", label: "Caderno", icon: Camera },
  { id: "leituras", label: "Leituras e vídeos", icon: BookOpen },
];

export const isJourneyView = (v: string | undefined): v is JourneyView => views.some((x) => x.id === v);

/**
 * "Meu percurso" com dados reais. A ideia é o aluno reconhecer a própria história: o que fez,
 * de que formas, sobre o quê, com quais livros e vídeos, e como uma produção antiga conversa com
 * uma recente. Nada de porcentagem ou pontuação (direção de montagem: "o histórico mostra
 * experiências e produções, não apenas porcentagem assistida").
 */
export function JourneyLive({
  journey,
  view = "visao",
  filters = {},
}: {
  journey: Journey | null;
  view?: JourneyView;
  filters?: { tipo?: string; tema?: string };
}) {
  if (!journey) {
    return (
      <>
        <PageHeader title="Meu percurso" description="Seu histórico de encontros e produções em inglês." />
        <Card>
          <p className="text-[0.9rem] leading-relaxed text-ink">
            Seu acesso ainda não está ligado ao seu cadastro de aluno. Fale com a Vanessa para ela concluir a configuração.
          </p>
        </Card>
      </>
    );
  }

  const { originals, revisions } = splitRevisions(journey.productions);
  const refById = new Map(journey.references.map((r) => [r.id, r]));
  const sessionTitle = new Map(journey.sessions.map((s) => [s.id, s.title]));
  const counts: Record<JourneyView, number | null> = {
    visao: null,
    encontros: journey.sessions.length,
    producoes: originals.length,
    caderno: journey.media.length,
    leituras: journey.references.length,
  };

  return (
    <>
      <PageHeader
        eyebrow={journey.startedOn ? `Desde ${dateBR(journey.startedOn)}` : undefined}
        title="Meu percurso"
        description="O que você produziu em inglês, encontro por encontro, do jeito que saiu."
      />

      <nav aria-label="Seções do percurso" className="-mx-1 mb-7 flex gap-1.5 overflow-x-auto px-1 pb-1">
        {views.map((v) => {
          const active = v.id === view;
          return (
            <Link
              key={v.id}
              href={journeyHref(v.id)}
              aria-current={active ? "page" : undefined}
              className={cn(
                "inline-flex shrink-0 items-center gap-2 rounded-full px-4 py-2.5 text-[0.84rem] font-semibold transition",
                active ? "bg-midnight text-snow" : "bg-card text-midnight shadow-card hover:bg-surface",
              )}
            >
              <v.icon aria-hidden className="size-4" />
              {v.label}
              {counts[v.id] !== null && (
                <span className={cn("rounded-full px-1.5 text-[0.7rem]", active ? "bg-snow/15" : "bg-surface text-purple")}>{counts[v.id]}</span>
              )}
            </Link>
          );
        })}
      </nav>

      {view === "visao" && <Overview journey={journey} />}

      {view === "encontros" &&
        (journey.sessions.length ? (
          <SessionTimeline sessions={journey.sessions} revisions={revisions} references={journey.references} />
        ) : (
          <Card>
            <EmptyState size="inline" icon={CalendarDays} title="Nenhum encontro publicado ainda" description="Os encontros aparecem aqui conforme a Vanessa for publicando." />
          </Card>
        ))}

      {view === "producoes" && (
        <ProductionsView
          journey={journey}
          originals={originals}
          revisions={revisions}
          refById={refById}
          sessionTitle={sessionTitle}
          filters={filters}
        />
      )}

      {view === "caderno" && (
        <Card>
          <CardHeader
            title="Seu caderno"
            icon={Camera}
            description="Cartas, traduções, resumos de capítulo e textos que você escreveu à mão. Toque numa página para ampliar."
          />
          {journey.media.length ? (
            <PhotoGallery photos={journey.media} />
          ) : (
            <EmptyState size="inline" icon={Camera} title="Nenhuma página por aqui ainda" description="Fotos do caderno e dos encontros aparecem aqui quando a Vanessa publicar." />
          )}
        </Card>
      )}

      {view === "leituras" &&
        (journey.references.length ? (
          <>
            <p className="-mt-2 mb-5 max-w-2xl text-[0.9rem] leading-relaxed text-muted">
              Livros, vídeos, filmes e conversas que viraram produção sua. Cada registro leva ao encontro em que aconteceu.
            </p>
            <ReferenceThreads threads={referenceThreads(journey.references, originals, journey.media)} />
          </>
        ) : (
          <Card>
            <EmptyState size="inline" icon={BookOpen} title="Nenhuma leitura registrada ainda" description="Quando um livro ou vídeo for trabalhado nos encontros, ele aparece aqui." />
          </Card>
        ))}
    </>
  );
}

/* Visão geral ------------------------------------------------------------------------------------ */

function Overview({ journey }: { journey: Journey }) {
  const { originals } = splitRevisions(journey.productions);
  const first = journey.startedOn;
  const last = journey.lastSessionOn;
  const months = first && last ? monthsBetween(first.slice(0, 7), last.slice(0, 7)) : [];
  const rep = repertoire(originals, journey.media, months);
  const themeList = themesOf(originals);
  const voice = [...journey.milestones].reverse().find((m) => m.quote);
  const pair = suggestedComparison(originals);
  const sessionTitle = new Map(journey.sessions.map((s) => [s.id, s.title]));
  const comparable: ComparableItem[] = originals
    .filter((p) => p.occurredOn)
    .map((p) => ({
      id: p.id,
      date: p.occurredOn!,
      form: formOf(p),
      sessionTitle: p.sessionId ? (sessionTitle.get(p.sessionId) ?? null) : null,
      content: p.content,
      words: wordCount(p.content),
    }))
    .sort((a, b) => a.date.localeCompare(b.date));
  const readings = journey.references.filter((r) => r.kind === "book").length;

  return (
    <div className="space-y-6">
      <Card className="relative overflow-hidden bg-midnight text-snow">
        <span aria-hidden className="absolute -right-10 -top-16 size-60 rounded-full bg-orange/20 blur-2xl" />
        <div className="relative grid gap-8 lg:grid-cols-[1.2fr_1fr] lg:items-end">
          <div>
            <Pill tone="solid" icon={Route}>
              Seu caminho até aqui
            </Pill>
            <h2 className="mt-4 max-w-2xl font-serif text-[clamp(1.4rem,1.1rem+1vw,1.9rem)] font-semibold leading-tight text-snow">
              {first && last
                ? `${durationLabel(first, last)} de encontros, ${originals.length} produções suas e ${rep.rows.length} formas diferentes de usar o inglês.`
                : "Seu percurso começa no primeiro encontro publicado."}
            </h2>
            {journey.goal && <p className="mt-3 max-w-xl text-[0.9rem] leading-relaxed text-snow/75">Objetivo combinado: {journey.goal}</p>}
            <dl className="mt-6 grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-4">
              <Fact label="Encontros" value={journey.sessions.length} />
              <Fact label="Produções" value={originals.length} />
              <Fact label="Páginas do caderno" value={journey.media.length} />
              <Fact label={readings === 1 ? "Livro trabalhado" : "Livros trabalhados"} value={readings} />
            </dl>
          </div>
          {voice?.quote && <VoiceQuote quote={voice.quote} date={voice.occurredOn} className="rounded-box bg-snow/8 p-5 ring-1 ring-snow/10" />}
        </div>
      </Card>

      <section className="grid gap-6 xl:grid-cols-[1fr_1.15fr]">
        {journey.milestones.length > 0 && (
          <Card>
            <CardHeader title="Momentos do seu percurso" icon={Sparkles} description="Pontos em que algo novo apareceu no seu inglês." />
            <MilestoneTimeline milestones={[...journey.milestones].reverse()} media={journey.media} />
          </Card>
        )}

        <div className="space-y-6">
          {rep.rows.length > 0 && (
            <Card>
              <CardHeader
                title="Formas que você já usou"
                icon={Layers}
                description="Cada ponto é um mês em que essa forma apareceu. Leia de cima para baixo para ver o repertório se abrindo."
              />
              <RepertoireMap months={rep.months} rows={rep.rows} />
            </Card>
          )}

          {themeList.length > 0 && (
            <Card>
              <CardHeader title="Sobre o que você fala" icon={Tags} description="Temas que voltam ao longo dos encontros. Toque para ver as produções." />
              <ThemeCloud themes={themeList} />
            </Card>
          )}
        </div>
      </section>

      {pair && comparable.length > 1 && (
        <Card>
          <CardHeader
            title="Antes e agora"
            icon={GitCompareArrows}
            description="Duas produções suas lado a lado. Já começa com a primeira e uma recente sobre um tema parecido; troque à vontade."
          />
          <Comparison items={comparable} initial={[pair[0].id, pair[1].id]} />
        </Card>
      )}
    </div>
  );
}

function Fact({ label, value }: { label: string; value: number }) {
  return (
    <div>
      <dt className="text-[0.72rem] font-semibold text-snow/60">{label}</dt>
      <dd className="mt-0.5 font-serif text-[1.6rem] font-semibold leading-none text-snow">{value}</dd>
    </div>
  );
}

/* Produções ---------------------------------------------------------------------------------------- */

function ProductionsView({
  journey,
  originals,
  revisions,
  refById,
  sessionTitle,
  filters,
}: {
  journey: Journey;
  originals: Journey["productions"];
  revisions: Map<string, Journey["productions"]>;
  refById: Map<string, Journey["references"][number]>;
  sessionTitle: Map<string, string | null>;
  filters: { tipo?: string; tema?: string };
}) {
  const forms = [...new Set(originals.map(formOf))];
  const themeList = themesOf(originals);
  const list = originals.filter((p) => (!filters.tipo || formOf(p) === filters.tipo) && (!filters.tema || p.tags.includes(filters.tema)));
  const withRevision = originals.filter((p) => revisions.has(p.id)).length;

  return (
    <section className="grid gap-6 xl:grid-cols-[1.3fr_.7fr]">
      <div className="min-w-0 space-y-4">
        <Card className="p-4 lg:p-5">
          <p className="mb-2.5 text-[0.74rem] font-semibold text-muted">Por forma</p>
          <ul className="flex flex-wrap gap-1.5">
            <FilterChip href={journeyHref("producoes", { tema: filters.tema })} active={!filters.tipo}>
              Todas
            </FilterChip>
            {forms.map((f) => (
              <FilterChip key={f} href={journeyHref("producoes", { tipo: filters.tipo === f ? undefined : f, tema: filters.tema })} active={filters.tipo === f}>
                {f}
              </FilterChip>
            ))}
          </ul>
          {themeList.length > 0 && (
            <>
              <p className="mb-2.5 mt-4 text-[0.74rem] font-semibold text-muted">Por tema</p>
              <ThemeCloud themes={themeList} active={filters.tema} />
            </>
          )}
        </Card>

        <p className="text-[0.82rem] text-muted" aria-live="polite">
          {list.length} {list.length === 1 ? "produção" : "produções"}
          {filters.tipo || filters.tema ? " com esse filtro" : ""}, da mais recente para a mais antiga.
        </p>

        {list.length === 0 ? (
          <Card>
            <EmptyState size="inline" icon={PenLine} title={messages.empty.productions.title} description={messages.empty.productions.description} />
          </Card>
        ) : (
          <ul className="space-y-3">
            {list.map((p) => (
              <li key={p.id}>
                <ProductionCard
                  production={p}
                  revisions={revisions.get(p.id)}
                  reference={p.referenceId ? refById.get(p.referenceId) : undefined}
                  sessionTitle={p.sessionId ? sessionTitle.get(p.sessionId) : null}
                />
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="space-y-6">
        <Card>
          <CardHeader title="Registrar uma produção" icon={PenLine} description="Um texto seu, do jeito que sair. Não precisa estar perfeito." />
          <ProductionForm />
        </Card>
        {withRevision > 0 && (
          <Card>
            <CardHeader title="Sua versão e a revisada" icon={Sparkles} />
            <p className="text-[0.86rem] leading-relaxed text-ink">
              {withRevision} {withRevision === 1 ? "produção tem" : "produções têm"} uma versão revisada guardada ao lado da sua. A sua continua
              exatamente como você produziu: comparar as duas mostra o caminho, não o erro.
            </p>
          </Card>
        )}
        {journey.lastSessionOn && (
          <p className="px-1 text-[0.78rem] text-muted">Último encontro registrado: {dateBR(journey.lastSessionOn)}.</p>
        )}
      </div>
    </section>
  );
}

function FilterChip({ href, active, children }: { href: string; active: boolean; children: React.ReactNode }) {
  return (
    <li>
      <Link
        href={href}
        aria-current={active ? "true" : undefined}
        className={cn(
          "inline-flex rounded-full px-3 py-1.5 text-[0.8rem] font-semibold transition",
          active ? "bg-purple text-snow" : "bg-canvas text-midnight hover:bg-surface",
        )}
      >
        {children}
      </Link>
    </li>
  );
}
