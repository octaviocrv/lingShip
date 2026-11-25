import Link from "next/link";
import { ClipboardList, FolderOpen, Layers, MessageSquareText } from "lucide-react";
import { routes } from "@/config/routes";
import type { ContentItem } from "@/domain/types";
import { dateBR } from "@/lib/format";
import { localDate } from "@/lib/lessons";
import { BtnLink, Card, CardHeader, CardLink, OpenCue, Pill } from "../components/ui";

/**
 * "Para estudar agora" no início do aluno: o que ele tem para fazer (atividades sem entrega,
 * prazo mais próximo primeiro), as devolutivas que a Vanessa deixou e o material mais recente.
 * Só aparece quando há algo de verdade por trás.
 */
export function StudyNow({ activities, materials, now, reviewDue = 0 }: { activities: ContentItem[]; materials: ContentItem[]; /** instante (ms) montado no servidor */ now: number; /** cartões de revisão para hoje */ reviewDue?: number }) {
  const today = localDate(now);
  const todo = activities
    .filter((a) => !a.submission)
    .sort((a, b) => (a.dueOn ?? "9999").localeCompare(b.dueOn ?? "9999") || b.createdAt.localeCompare(a.createdAt))
    .slice(0, 3);
  const feedback = activities
    .filter((a) => a.submission?.feedback)
    .sort((a, b) => (b.submission?.submittedAt ?? "").localeCompare(a.submission?.submittedAt ?? ""))
    .slice(0, 2);
  const material = materials[0];

  if (!todo.length && !feedback.length && !material && !reviewDue) return null;

  return (
    <section className="mb-6 grid gap-6 lg:grid-cols-2">
      {(todo.length > 0 || feedback.length > 0) && (
        <Card>
          <CardHeader title="Para fazer" icon={ClipboardList} action={<CardLink href={routes.platform.student.exercises}>Todas</CardLink>} />
          {todo.length === 0 ? (
            <p className="text-[0.86rem] text-muted">Tudo entregue por aqui.</p>
          ) : (
            <ul className="divide-y divide-hairline">
              {todo.map((a) => {
                const late = a.dueOn !== null && a.dueOn < today;
                return (
                  <li key={a.id}>
                    <Link href={routes.platform.student.exercise(a.id)} className="group flex flex-wrap items-center justify-between gap-2 rounded-md py-3 transition-colors hover:bg-surface/60">
                      <span className="text-[0.92rem] font-semibold text-midnight">{a.title}</span>
                      <span className="flex items-center gap-3">
                        {a.dueOn ? <Pill tone={late ? "warning" : "neutral"}>{late ? `Venceu em ${dateBR(a.dueOn)}` : `Até ${dateBR(a.dueOn)}`}</Pill> : <Pill tone="neutral">Sem prazo</Pill>}
                        <OpenCue label="Fazer" />
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
          {feedback.length > 0 && (
            <>
              <h3 className="mt-5 flex items-center gap-2 text-[0.78rem] font-bold uppercase tracking-[0.12em] text-purple">
                <MessageSquareText aria-hidden className="size-4" />
                Comentários da Vanessa
              </h3>
              <ul className="mt-2 space-y-3">
                {feedback.map((a) => (
                  <li key={a.id}>
                    <Link href={routes.platform.student.exercise(a.id)} className="group block rounded-tile bg-surface p-4 transition-colors hover:bg-surface/70">
                      <p className="text-[0.84rem] font-semibold text-midnight">{a.title}</p>
                      <p className="mt-1 line-clamp-3 text-[0.84rem] leading-relaxed text-ink">{a.submission?.feedback}</p>
                      <p className="mt-2"><OpenCue label="Ler tudo" /></p>
                    </Link>
                  </li>
                ))}
              </ul>
            </>
          )}
        </Card>
      )}
      {reviewDue > 0 && (
        <Card className="bg-surface">
          <CardHeader title="Revisão do dia" icon={Layers} />
          <p className="font-serif text-[1.12rem] font-semibold leading-snug text-midnight">
            {reviewDue} cartão{reviewDue > 1 ? "ões" : ""} para revisar hoje
          </p>
          <p className="mt-2 text-[0.86rem] text-muted">Leva poucos minutos e ajuda a fixar o que vocês trabalharam nos encontros.</p>
          <BtnLink href={routes.platform.student.review} size="sm" className="mt-4">Começar revisão</BtnLink>
        </Card>
      )}
      {material && (
        <Card>
          <CardHeader title="Material mais recente" icon={FolderOpen} action={<CardLink href={routes.platform.student.materials}>Biblioteca</CardLink>} />
          <p className="font-serif text-[1.12rem] font-semibold leading-snug text-midnight">{material.title}</p>
          {material.description && <p className="mt-2 line-clamp-3 text-[0.86rem] leading-relaxed text-muted">{material.description}</p>}
          <p className="mt-3 text-[0.76rem] text-muted">
            Publicado em {dateBR(localDate(Date.parse(material.createdAt)))}
            {material.attachments.length > 0 && ` · ${material.attachments.length} arquivo(s)`}
          </p>
        </Card>
      )}
    </section>
  );
}
