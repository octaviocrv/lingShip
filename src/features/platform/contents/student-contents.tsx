import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, CalendarClock, CheckCircle2, ClipboardList, Download, ExternalLink, FileText, FolderOpen } from "lucide-react";
import { routes } from "@/config/routes";
import { EmptyState } from "@/components/feedback";
import type { AttachmentFile, ContentItem } from "@/domain/types";
import { requireRole } from "@/server/auth/session";
import { getContent, listMyActivities, listMyMaterials } from "@/server/repositories/contents";
import { btnClass, Card, CardHeader, IconTile, OpenCue, PageHeader, Pill } from "../components/ui";
import { fileSize } from "../courses/limits";
import { SubmissionForm } from "./submission-form";

const S = routes.platform.student;
// mesmo visual do inputClass dos formulários (aquele arquivo é "use client": não dá para importar a constante aqui)
const searchInput =
  "mt-1.5 h-11 w-full rounded-tile border border-hairline bg-snow/60 px-4 text-[0.9rem] font-normal text-ink outline-none transition focus:border-purple/40 focus:bg-card focus:shadow-[0_0_0_4px_rgb(109_63_192/0.1)]";

const day = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString("pt-BR", { day: "2-digit", month: "long" });

function Files({ files }: { files: AttachmentFile[] }) {
  if (!files.length) return null;
  return (
    <ul className="space-y-2">
      {files.map((a) => (
        <li key={a.id}>
          {a.url ? (
            <a href={a.url} className="flex items-center gap-3 rounded-tile bg-canvas px-3.5 py-2.5 transition-colors hover:bg-surface">
              <FileText aria-hidden className="size-4 shrink-0 text-purple" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[0.86rem] font-semibold text-midnight">{a.name}</span>
                <span className="text-[0.72rem] text-muted">{fileSize(a.sizeBytes)}</span>
              </span>
              <Download aria-hidden className="size-4 shrink-0 text-purple" />
              <span className="sr-only">Baixar</span>
            </a>
          ) : (
            <span className="block rounded-tile bg-canvas px-3.5 py-2.5 text-[0.86rem] text-muted">{a.name} (indisponível agora)</span>
          )}
        </li>
      ))}
    </ul>
  );
}

/* ----------------------------------------------------------------------------------------- */
/* Materiais                                                                                 */
/* ----------------------------------------------------------------------------------------- */

const fold = (text: string) => text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

export type MaterialFilter = { q?: string; tipo?: string };
const materialTypes = [
  ["", "Todos"],
  ["arquivo", "Com arquivo"],
  ["link", "Com link"],
] as const;

/** Filtra por texto (título e descrição, sem diferenciar acentos) e por tipo (arquivo ou link). */
function filterMaterials(items: ContentItem[], { q, tipo }: MaterialFilter) {
  const term = fold(q?.trim() ?? "");
  return items.filter((m) => {
    if (tipo === "arquivo" && m.attachments.length === 0) return false;
    if (tipo === "link" && !m.url) return false;
    if (!term) return true;
    return fold(`${m.title} ${m.description ?? ""} ${m.attachments.map((a) => a.name).join(" ")}`).includes(term);
  });
}

export async function StudentMaterials({ filter = {} }: { filter?: MaterialFilter } = {}) {
  const all = await listMyMaterials();
  const materials = filterMaterials(all, filter);
  const filtering = Boolean(filter.q?.trim() || filter.tipo);
  return (
    <>
      <PageHeader title="Materiais" description="Arquivos, leituras e indicações da Vanessa." />
      {all.length > 0 && (
        <form method="get" role="search" aria-label="Buscar nos materiais" className="mb-6 flex flex-wrap items-end gap-3">
          <label htmlFor="materiais-busca" className="min-w-56 flex-1 text-[0.8rem] font-semibold text-midnight">
            Buscar
            <input id="materiais-busca" name="q" type="search" defaultValue={filter.q ?? ""} placeholder="Título, assunto ou nome do arquivo" className={searchInput} />
          </label>
          <label htmlFor="materiais-tipo" className="text-[0.8rem] font-semibold text-midnight">
            Tipo
            <select id="materiais-tipo" name="tipo" defaultValue={filter.tipo ?? ""} className={searchInput}>
              {materialTypes.map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
          </label>
          <button type="submit" className={btnClass("secondary", "md")}>Filtrar</button>
          {filtering && <Link href={S.materials} className="pb-3 text-[0.84rem] font-semibold text-purple hover:text-purple-deep">Limpar</Link>}
        </form>
      )}
      {filtering && all.length > 0 && <p className="mb-4 text-[0.84rem] text-muted" aria-live="polite">{materials.length} de {all.length} materiais</p>}
      {materials.length === 0 ? (
        filtering && all.length > 0 ? (
          <EmptyState icon={FolderOpen} title="Nenhum material encontrado" description="Tente outra palavra ou limpe o filtro." />
        ) : (
          <EmptyState icon={FolderOpen} title="Nenhum material por aqui ainda" description="Quando a Vanessa publicar um material, ele aparece aqui." />
        )
      ) : (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {materials.map((m) => (
            <Card key={m.id} as="article" className="flex flex-col">
              <IconTile icon={FolderOpen} />
              <h2 className="mt-4 font-serif text-[1.2rem] font-semibold leading-snug text-midnight">{m.title}</h2>
              {m.description && <p className="mt-2 whitespace-pre-line text-[0.86rem] leading-relaxed text-muted">{m.description}</p>}
              <div className="mt-5 space-y-2.5 border-t border-hairline pt-4">
                {m.url && (
                  <a href={m.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 text-[0.84rem] font-semibold text-purple hover:text-purple-deep">
                    <ExternalLink aria-hidden className="size-4" />
                    Abrir link
                  </a>
                )}
                <Files files={m.attachments} />
              </div>
            </Card>
          ))}
        </div>
      )}
    </>
  );
}

/* ----------------------------------------------------------------------------------------- */
/* Exercícios (atividades)                                                                   */
/* ----------------------------------------------------------------------------------------- */

function ActivityStatus({ item }: { item: ContentItem }) {
  return item.submission ? (
    <Pill tone="success" icon={CheckCircle2}>
      Entregue
    </Pill>
  ) : (
    <Pill tone="orange">A fazer</Pill>
  );
}

function Section({ title, list }: { title: string; list: ContentItem[] }) {
  if (list.length === 0) return null;
  return (
      <section className="mb-9" aria-label={title}>
        <h2 className="mb-4 font-sans text-[1.05rem] font-semibold text-midnight">{title}</h2>
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {list.map((a) => (
            <Card key={a.id} as="article" className="group relative flex min-h-44 flex-col">
              <div className="flex items-start justify-between gap-3">
                <IconTile icon={ClipboardList} tone="orange" />
                <ActivityStatus item={a} />
              </div>
              <h3 className="mt-4 font-serif text-[1.15rem] font-semibold leading-snug text-midnight">
                <Link href={S.exercise(a.id)} className="outline-none after:absolute after:inset-0 after:rounded-box hover:text-purple focus-visible:after:outline-2 focus-visible:after:outline-purple">
                  {a.title}
                </Link>
              </h3>
              <div className="mt-auto flex items-center justify-between gap-3 pt-4">
                {a.dueOn ? (
                  <p className="inline-flex items-center gap-1.5 text-[0.78rem] text-muted">
                    <CalendarClock aria-hidden className="size-3.5" />
                    Prazo: {day(a.dueOn)}
                  </p>
                ) : <span />}
                <OpenCue label="Fazer" />
              </div>
            </Card>
          ))}
        </div>
      </section>
    );
}

export async function StudentActivities() {
  const session = await requireRole("student");
  const items = await listMyActivities(session.studentId);
  const todo = items.filter((i) => !i.submission);
  const done = items.filter((i) => i.submission);

  return (
    <>
      <PageHeader title="Exercícios" description="Atividades da Vanessa para entregar no seu tempo." />
      {items.length === 0 ? (
        <EmptyState icon={ClipboardList} title="Nenhuma atividade por aqui ainda" description="Quando a Vanessa publicar uma atividade, ela aparece aqui." />
      ) : (
        <>
          <Section title="A fazer" list={todo} />
          <Section title="Já entregues" list={done} />
        </>
      )}
    </>
  );
}

export async function ActivityDetail({ activityId }: { activityId: string }) {
  const session = await requireRole("student");
  const item = await getContent("activity", activityId, session.studentId);
  if (!item) notFound();

  return (
    <div>
      <Link href={S.exercises} className="mb-5 inline-flex items-center gap-1.5 text-[0.84rem] font-semibold text-purple hover:text-purple-deep">
        <ArrowLeft aria-hidden className="size-4" />
        Exercícios
      </Link>

      <div className="mb-7 max-w-3xl">
        <div className="mb-2 flex flex-wrap items-center gap-3">
          <p className="text-[0.78rem] font-semibold text-purple">Atividade</p>
          <ActivityStatus item={item} />
          {item.dueOn && (
            <span className="inline-flex items-center gap-1.5 text-[0.78rem] text-muted">
              <CalendarClock aria-hidden className="size-3.5" />
              Prazo: {day(item.dueOn)}
            </span>
          )}
        </div>
        <h1 className="font-serif text-[clamp(1.5rem,1.15rem+1vw,2rem)] font-semibold leading-tight text-midnight">{item.title}</h1>
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <Card>
          <CardHeader title="O que fazer" icon={ClipboardList} />
          {item.description ? (
            <p className="whitespace-pre-line text-[0.95rem] leading-relaxed text-ink">{item.description}</p>
          ) : (
            <p className="text-[0.9rem] text-muted">A Vanessa não escreveu as instruções. Veja os arquivos abaixo, se houver.</p>
          )}
          {item.attachments.length > 0 && (
            <div className="mt-5 border-t border-hairline pt-4">
              <Files files={item.attachments} />
            </div>
          )}
        </Card>

        <Card>
          <CardHeader
            title={item.submission ? "Sua entrega" : "Sua resposta"}
            icon={CheckCircle2}
            description={item.submission?.feedback ? 'Entrega revisada pela Vanessa.' : item.submission ? "Já recebemos. Você pode editar e enviar de novo enquanto ela não for revisada." : "Escreva, anexe um áudio ou os dois."}
          />
          {item.submission?.feedback ? <div>{item.submission.body && <p className="whitespace-pre-line text-sm">{item.submission.body}</p>}{item.submission.fileUrl && <a className="mt-3 inline-block text-sm font-semibold text-purple" href={item.submission.fileUrl}>Baixar {item.submission.fileName ?? 'entrega'}</a>}<p className="mt-3 text-xs text-muted">Para reenviar esta entrega revisada, peça à Vanessa para reabrir a revisão.</p></div> : <SubmissionForm assignmentId={item.id} submission={item.submission} />}
          {item.submission?.feedback && <section className="mt-5 rounded-tile bg-surface p-4"><h3 className="font-semibold text-purple">Comentário da Vanessa</h3><p className="mt-2 whitespace-pre-line text-sm leading-relaxed">{item.submission.feedback}</p></section>}
        </Card>
      </div>
    </div>
  );
}
