import Link from "next/link";
import { ArrowLeft, CalendarDays, FileClock, KeyRound, Lock, MessageSquareText, Target } from "lucide-react";
import { EmptyState } from "@/components/feedback";
import { messages } from "@/config/messages";
import { routes } from "@/config/routes";
import { dateBR } from "@/lib/format";
import { productionKindLabel, studentStatusLabel, type Production, type StudentDetail } from "@/domain/types";
import { Avatar, Card, CardHeader, PageHeader, Pill } from "../components/ui";
import { ProductionVisibility, StudentActions } from "./student-actions";

const initialsOf = (name: string) =>
  name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");

/** Ficha individual: perfil, observações privadas e a linha do tempo de encontros e produções. */
export function StudentDetailView({ student }: { student: StudentDetail }) {
  return (
    <>
      <Link
        href={routes.platform.teacher.students}
        className="mb-4 inline-flex items-center gap-1.5 rounded-md text-[0.82rem] font-semibold text-purple hover:text-purple-deep"
      >
        <ArrowLeft aria-hidden className="size-4" />
        Todos os alunos
      </Link>

      <PageHeader
        title={student.fullName}
        description={student.email ?? "Sem e-mail cadastrado"}
        eyebrow={
          <span className="flex flex-wrap items-center gap-2">
            <Avatar initials={initialsOf(student.fullName)} size="sm" />
            <Pill tone={student.status === "active" ? "success" : "neutral"}>{studentStatusLabel[student.status]}</Pill>
            {student.hasAccount ? (
              <Pill tone="success" icon={KeyRound}>
                Tem acesso
              </Pill>
            ) : (
              <Pill>Sem conta</Pill>
            )}
            {student.isMinor && <Pill tone="orange">Menor de idade</Pill>}
          </span>
        }
        actions={
          <StudentActions studentId={student.id} hasAccount={student.hasAccount} hasEmail={Boolean(student.email)} drafts={student.drafts} />
        }
      />

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <div className="space-y-6">
          <Card>
            <CardHeader
              title="Linha do tempo"
              icon={CalendarDays}
              description={`${student.sessions} ${student.sessions === 1 ? "encontro" : "encontros"} · ${student.productions} ${student.productions === 1 ? "produção" : "produções"}. O que está em rascunho ainda não aparece para o aluno.`}
            />
            {student.timeline.length === 0 && student.loose.length === 0 && (
              <EmptyState size="inline" icon={CalendarDays} title={messages.empty.timeline.title} description={messages.empty.timeline.description} />
            )}
            <ol className="space-y-5">
              {student.timeline.map((session) => (
                <li key={session.id} className="rounded-tile border border-hairline p-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-semibold text-midnight">{dateBR(session.heldOn)}</p>
                    {session.title && <p className="text-[0.86rem] text-muted">{session.title}</p>}
                    {session.status === "draft" && (
                      <Pill tone="warning" icon={FileClock}>
                        Rascunho
                      </Pill>
                    )}
                  </div>
                  {session.summary && <p className="mt-2 text-[0.88rem] leading-relaxed text-ink">{session.summary}</p>}
                  {session.productions.length === 0 ? (
                    <p className="mt-2 text-[0.82rem] text-muted">Sem produção registrada neste encontro.</p>
                  ) : (
                    <ul className="mt-3 space-y-2.5">
                      {session.productions.map((production) => (
                        <ProductionItem key={production.id} production={production} studentId={student.id} />
                      ))}
                    </ul>
                  )}
                </li>
              ))}
            </ol>
          </Card>

          {student.loose.length > 0 && (
            <Card>
              <CardHeader title="Produções sem encontro" description="Registros sem data ou sem um encontro associado." />
              <ul className="space-y-2.5">
                {student.loose.map((production) => (
                  <ProductionItem key={production.id} production={production} studentId={student.id} />
                ))}
              </ul>
            </Card>
          )}
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader title="Perfil" icon={Target} />
            <dl className="space-y-3 text-[0.88rem]">
              <Row label="Objetivo" value={student.goal} />
              <Row label="Área de atuação" value={student.occupation} />
              <Row label="WhatsApp" value={student.phone} />
            </dl>
          </Card>

          <Card>
            <CardHeader
              title="Observações suas"
              icon={Lock}
              description="Privadas: só você vê. O aluno nunca tem acesso a esta área."
            />
            {student.notes.length === 0 ? (
              <p className="text-[0.86rem] text-muted">Nenhuma observação registrada.</p>
            ) : (
              <ul className="space-y-3">
                {student.notes.map((note) => (
                  <li key={note.id} className="rounded-tile bg-canvas/75 p-3.5">
                    <p className="text-[0.7rem] font-bold uppercase tracking-[0.1em] text-purple">{note.topic.replace(/^importado:\s*/i, "")}</p>
                    <p className="mt-1 text-[0.86rem] leading-relaxed text-ink">{note.body}</p>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>
    </>
  );
}

function Row({ label, value }: { label: string; value: string | null }) {
  return (
    <div>
      <dt className="text-[0.74rem] font-semibold uppercase tracking-[0.08em] text-muted">{label}</dt>
      <dd className="mt-0.5 text-ink">{value ?? <span className="text-muted">Não informado</span>}</dd>
    </div>
  );
}

function ProductionItem({ production, studentId }: { production: Production; studentId: string }) {
  const published = production.status === "published";
  return (
    <li className="rounded-tile bg-canvas/60 p-3.5">
      <details>
        <summary className="flex cursor-pointer list-none flex-wrap items-center gap-2 text-[0.84rem]">
          <MessageSquareText aria-hidden className="size-4 text-purple" />
          <span className="font-semibold text-midnight">{production.title || productionKindLabel[production.kind]}</span>
          <Pill>{productionKindLabel[production.kind]}</Pill>
          {!published && (
            <Pill tone="warning" icon={FileClock}>
              Rascunho
            </Pill>
          )}
          <span className="ml-auto line-clamp-1 max-w-[18rem] text-[0.78rem] text-muted max-sm:hidden">{production.content}</span>
        </summary>
        <p className="mt-3 whitespace-pre-line text-[0.88rem] leading-relaxed text-ink">{production.content}</p>
        <div className="mt-2">
          <ProductionVisibility productionId={production.id} studentId={studentId} published={published} />
        </div>
      </details>
    </li>
  );
}
