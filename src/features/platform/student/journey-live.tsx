import Link from "next/link";
import { BookOpen, CalendarDays, Camera, PenLine, Sparkles } from "lucide-react";
import { EmptyState } from "@/components/feedback";
import { Notice } from "@/components/feedback/notice";
import { messages } from "@/config/messages";
import { dateBR } from "@/lib/format";
import { localDate } from "@/lib/lessons";
import { cn } from "@/lib/cn";
import type { Journey } from "@/server/repositories/journey";
import { Card, CardHeader, PageHeader } from "../components/ui";
import { ProductionForm } from "./production-form";
import type { PathData } from "./journey/analytics";
import { JourneyAnalytics } from "./journey/analytics-view";
import { BeforeAfter } from "./journey/before-after";
import { formOf, referenceThreads, splitRevisions, themes as themesOf } from "./journey/insights";
import { JourneyTabs, PeriodControl } from "./journey/period";
import { PhotoGallery } from "./journey/photo-gallery";
import { ProductionCard } from "./journey/production-card";
import { journeyHref, ReferenceThreads, SessionTimeline, ThemeCloud, type JourneyView } from "./journey/sections";

const VIEW_IDS: JourneyView[] = ["visao", "linguagem", "antes", "encontros", "producoes", "caderno", "leituras"];
export const isJourneyView = (v: string | undefined): v is JourneyView => VIEW_IDS.includes(v as JourneyView);

/**
 * Do registro do servidor para o formato que os gráficos usam no navegador: só o que é preciso
 * (sem caminhos de arquivo), com as versões revisadas presas à produção original.
 */
function toPathData(journey: Journey): PathData {
  const { originals, revisions } = splitRevisions(journey.productions);
  return {
    firstName: journey.firstName,
    today: localDate(Date.now()),
    startedOn: journey.startedOn,
    goal: journey.goal,
    focus: journey.focus,
    sessions: journey.sessions.map((s) => ({ id: s.id, date: s.heldOn, title: s.title })),
    productions: originals.map((p) => ({
      id: p.id,
      date: p.occurredOn,
      kind: p.kind,
      form: formOf(p),
      title: p.title,
      content: p.content,
      tags: p.tags,
      referenceId: p.referenceId,
      sessionId: p.sessionId,
      source: p.source,
      revisions: (revisions.get(p.id) ?? []).map((r) => ({ id: r.id, content: r.content, note: r.revisionNote })),
    })),
    media: journey.media.map((m) => ({ id: m.id, date: m.date, sessionId: m.sessionId, url: m.url, caption: m.caption })),
    references: journey.references.map((r) => ({ id: r.id, kind: r.kind, title: r.title })),
    milestones: journey.milestones.map((m) => ({ id: m.id, date: m.occurredOn, title: m.title, body: m.body, quote: m.quote, mediaId: m.mediaId })),
    activities: journey.activities,
    courseLessons: journey.courseLessons,
    courses: journey.courses,
  };
}

/**
 * "Meu percurso" com dados reais: painel de acompanhamento (Panorama e Linguagem, com período),
 * comparação entre produções (Antes e agora) e o portfólio (encontros, produções, caderno,
 * leituras). Nada de nota, nível ou porcentagem de domínio: só contagens com critério explícito,
 * trechos literais e o que a Vanessa escreveu.
 */
export function JourneyLive({
  journey,
  view = "visao",
  filters = {},
}: {
  journey: Journey | null;
  view?: JourneyView;
  filters?: { tipo?: string; tema?: string; a?: string; b?: string };
}) {
  if (!journey) {
    return (
      <>
        <PageHeader title="Meu percurso" description="Seus encontros e práticas em inglês." />
        <Card>
          <p className="text-[0.9rem] leading-relaxed text-ink">
            Seu acesso ainda não está ligado ao seu cadastro. Fale com a Vanessa para ela terminar a configuração.
          </p>
        </Card>
      </>
    );
  }

  const { originals, revisions } = splitRevisions(journey.productions);
  const refById = new Map(journey.references.map((r) => [r.id, r]));
  const sessionTitle = new Map(journey.sessions.map((s) => [s.id, s.title]));
  const data = view === "visao" || view === "linguagem" || view === "antes" ? toPathData(journey) : null;

  return (
    <>
      <PageHeader
        eyebrow="Meu percurso"
        title={`Olá, ${journey.firstName.split(" ")[0]}`}
        description={journey.startedOn ? `Seu acompanhamento em inglês desde ${dateBR(journey.startedOn)}.` : "Seu acompanhamento em inglês."}
        actions={view === "visao" || view === "linguagem" ? <PeriodControl /> : undefined}
      />

      {(view === "visao" || view === "linguagem") && (
        <Notice tone="info" className="mb-6" title="Como ler esta tela">
          {view === "visao" ? (
            <p>Este resumo reúne seus encontros, práticas e atividades no período escolhido. Use os números para acompanhar seu ritmo e abra os registros para ver o que está por trás deles.</p>
          ) : (
            <ul className="list-disc space-y-1 pl-5">
              <li><strong>Jeitos de dizer:</strong> cada número indica em quantas práticas do mês aquele jeito apareceu. “Práticas” conta registros; “Expressões” conta os tipos de prática. Toque em uma linha para ler suas frases.</li>
              <li><strong>Quando apareceu:</strong> “voltou” significa que apareceu em meses diferentes; “uma prática há mais de 60 dias” descreve apenas a frequência registrada.</li>
              <li><strong>Outros quadros:</strong> acompanhe as palavras diferentes que usou, os assuntos que retomou e suas versões revisadas.</li>
            </ul>
          )}
        </Notice>
      )}
      {view === "antes" && (
        <Notice tone="info" className="mb-6" title="Como ler esta tela">
          <p>Escolha duas práticas para ler os textos lado a lado. As contagens descrevem cada texto; “só neste texto” indica um jeito de dizer encontrado em apenas uma das práticas. A comparação não é uma nota.</p>
        </Notice>
      )}

      <div className="mb-6">
        <JourneyTabs
          view={view}
          counts={{ encontros: journey.sessions.length, producoes: originals.length, caderno: journey.media.length, leituras: journey.references.length }}
        />
      </div>

      {data && (view === "visao" || view === "linguagem") && <JourneyAnalytics data={data} view={view} />}

      {data && view === "antes" && (
        <div className="jx-view">
          <BeforeAfter data={data} initial={{ a: filters.a, b: filters.b }} />
        </div>
      )}

      {view === "encontros" &&
        (journey.sessions.length ? (
          <div className="jx-view">
            <SessionTimeline sessions={journey.sessions} revisions={revisions} references={journey.references} />
          </div>
        ) : (
          <Card>
            <EmptyState size="inline" icon={CalendarDays} title="Nenhum encontro publicado ainda" description="Os encontros aparecem aqui conforme a Vanessa for publicando." />
          </Card>
        ))}

      {view === "producoes" && (
        <div className="jx-view">
          <ProductionsView
            journey={journey}
            originals={originals}
            revisions={revisions}
            refById={refById}
            sessionTitle={sessionTitle}
            filters={filters}
          />
        </div>
      )}

      {view === "caderno" && (
        <Card className="jx-view">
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
          <div className="jx-view">
            <p className="-mt-2 mb-5 max-w-2xl text-[0.9rem] leading-relaxed text-muted">
              Livros, vídeos, filmes e conversas que viraram prática sua. Cada registro leva ao encontro em que aconteceu.
            </p>
            <ReferenceThreads threads={referenceThreads(journey.references, originals, journey.media)} />
          </div>
        ) : (
          <Card>
            <EmptyState size="inline" icon={BookOpen} title="Nenhuma leitura registrada ainda" description="Quando um livro ou vídeo for trabalhado nos encontros, ele aparece aqui." />
          </Card>
        ))}
    </>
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
          <p className="mb-2.5 text-[0.74rem] font-semibold text-muted">Por tipo</p>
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
              <p className="mb-2.5 mt-4 text-[0.74rem] font-semibold text-muted">Por assunto</p>
              <ThemeCloud themes={themeList} active={filters.tema} />
            </>
          )}
        </Card>

        <p className="text-[0.82rem] text-muted" aria-live="polite">
          {list.length} {list.length === 1 ? "prática" : "práticas"}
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
          <CardHeader title="Registrar uma prática" icon={PenLine} description="Um texto seu, do jeito que sair. Não precisa estar perfeito." />
          <ProductionForm />
        </Card>
        {withRevision > 0 && (
          <Card>
            <CardHeader title="Sua versão e a revisada" icon={Sparkles} />
            <p className="text-[0.86rem] leading-relaxed text-ink">
              {withRevision} {withRevision === 1 ? "prática tem" : "práticas têm"} uma versão revisada guardada ao lado da sua. A sua continua
              exatamente como você fez: comparar as duas mostra o seu caminho, não o erro.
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
