import {
  BookOpen,
  Bookmark,
  Clapperboard,
  FileText,
  Mic,
  MonitorPlay,
  Music,
  Sparkles,
  Tv,
  type LucideIcon,
} from "lucide-react";
import type { Production, ReferenceKind, StudyReference } from "@/domain/types";
import { referenceKindLabel } from "@/domain/types";
import { dateBR } from "@/lib/format";
import { cn } from "@/lib/cn";
import { Pill } from "../../components/ui";
import { argumentSteps, formOf, revisedDiff, wordCount } from "./insights";

export const referenceIcon: Record<ReferenceKind, LucideIcon> = {
  book: BookOpen,
  film: Clapperboard,
  video: MonitorPlay,
  talk: Mic,
  program: Tv,
  song: Music,
  article: FileText,
  other: Bookmark,
};

export function ReferenceChip({ reference }: { reference: StudyReference }) {
  const Icon = referenceIcon[reference.kind];
  return (
    <span className="inline-flex max-w-full items-center gap-1.5 rounded-full bg-orange/12 px-2.5 py-1 text-[0.72rem] font-semibold leading-none text-orange-deep">
      <Icon aria-hidden className="size-3.5 shrink-0" strokeWidth={2.2} />
      <span className="sr-only">{referenceKindLabel[reference.kind]}: </span>
      <span className="truncate">{reference.title}</span>
    </span>
  );
}

const LONG = 110; // palavras: acima disso o texto começa recolhido

/** Texto do aluno exatamente como foi registrado (quebras de linha preservadas). */
function Body({ text, className }: { text: string; className?: string }) {
  const steps = argumentSteps(text);
  if (steps) {
    return (
      <ol className={cn("space-y-2.5", className)}>
        {steps.map((s, i) => (
          <li key={i} className="grid gap-1 sm:grid-cols-[7.5rem_1fr] sm:gap-3">
            <span className="text-[0.72rem] font-bold uppercase tracking-[0.12em] text-purple sm:pt-0.5">{s.step}</span>
            <p className="text-[0.92rem] leading-relaxed text-ink">{s.text}</p>
          </li>
        ))}
      </ol>
    );
  }
  return <p className={cn("whitespace-pre-line text-[0.92rem] leading-relaxed text-ink", className)}>{text}</p>;
}

function RevisedBody({ original, revised }: { original: string; revised: string }) {
  const parts = revisedDiff(original, revised);
  return (
    <p className="whitespace-pre-line text-[0.92rem] leading-relaxed text-ink">
      {parts.map((p, i) =>
        p.changed ? (
          <mark key={i} className="rounded-[3px] bg-lilac px-0.5 text-midnight">
            {p.text}
          </mark>
        ) : (
          <span key={i}>{p.text}</span>
        ),
      )}
    </p>
  );
}

function Collapsible({ long, preview, children }: { long: boolean; preview: string; children: React.ReactNode }) {
  if (!long) return <div className="mt-3">{children}</div>;
  return (
    <details className="group mt-3">
      <summary className="cursor-pointer list-none [&::-webkit-details-marker]:hidden">
        <p className="line-clamp-3 whitespace-pre-line text-[0.92rem] leading-relaxed text-ink group-open:hidden">{preview}</p>
        <span className="mt-2 inline-flex text-[0.8rem] font-semibold text-purple group-open:hidden">Ler completo</span>
      </summary>
      {children}
    </details>
  );
}

/**
 * Uma produção do aluno. Com correção/reescrita: a versão do aluno vem primeiro ("Sua versão"),
 * a revisada ao lado, com o que mudou em destaque. O original nunca é alterado.
 */
export function ProductionCard({
  production,
  revisions = [],
  reference,
  showDate = true,
  sessionTitle,
}: {
  production: Production;
  revisions?: Production[];
  reference?: StudyReference;
  showDate?: boolean;
  sessionTitle?: string | null;
}) {
  const form = formOf(production);
  const label = production.title && production.title.toLowerCase() !== form.toLowerCase() ? production.title : null;
  const revision = revisions[0];
  const words = wordCount(production.content);
  const long = words + (revision ? wordCount(revision.content) : 0) > LONG;

  return (
    <article className="rounded-tile bg-canvas/70 p-4">
      <header className="flex flex-wrap items-center gap-2">
        <Pill tone="purple">{form}</Pill>
        {label && <span className="text-[0.78rem] font-semibold text-midnight">{label}</span>}
        {showDate && <span className="text-[0.78rem] text-muted">{dateBR(production.occurredOn)}</span>}
        {sessionTitle && <span className="text-[0.78rem] text-muted">· {sessionTitle}</span>}
        {reference && <ReferenceChip reference={reference} />}
        {revision && (
          <Pill tone="success" icon={Sparkles}>
            {revisions.length > 1 ? `${revisions.length} versões revisadas` : "Com versão revisada"}
          </Pill>
        )}
        {production.source === "student" && <Pill>Registrada por você</Pill>}
      </header>

      <Collapsible long={long} preview={production.content}>
        {revision ? (
          <div className="grid gap-3 lg:grid-cols-2">
            <section className="rounded-tile bg-card p-4">
              <h4 className="mb-2 text-[0.7rem] font-bold uppercase tracking-[0.14em] text-muted">Sua versão</h4>
              <Body text={production.content} />
            </section>
            {revisions.map((r) => (
              <section key={r.id} className="rounded-tile border border-purple/15 bg-card p-4">
                <h4 className="mb-2 text-[0.7rem] font-bold uppercase tracking-[0.14em] text-purple">
                  {r.revisionNote ?? "Versão revisada"}
                </h4>
                <RevisedBody original={production.content} revised={r.content} />
              </section>
            ))}
            <p className="text-[0.74rem] text-muted lg:col-span-2">
              Em destaque, o que mudou na versão revisada. A sua versão fica guardada exatamente como você produziu.
            </p>
          </div>
        ) : (
          <Body text={production.content} />
        )}
      </Collapsible>
    </article>
  );
}
