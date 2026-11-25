import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, CalendarClock, CheckCircle2, ClipboardList, Download, ExternalLink, FileText, FolderOpen } from "lucide-react";
import { routes } from "@/config/routes";
import { cn } from "@/lib/cn";
import { localDate } from "@/lib/lessons";
import { EmptyState } from "@/components/feedback";
import type { AttachmentFile, ContentItem } from "@/domain/types";
import { requireRole } from "@/server/auth/session";
import { getContent, listMyActivities, listMyMaterials } from "@/server/repositories/contents";
import { btnClass, Card, CardHeader, IconTile, OpenCue, PageHeader, Pill } from "../components/ui";
import { fileSize } from "../courses/limits";
import { BookCard } from "./book-card";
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
          {a.url && a.mimeType === "application/pdf" ? (
            <BookCard id={a.id} name={a.name} size={fileSize(a.sizeBytes)} />
          ) : a.url ? (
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
/* Minhas tarefas (as atividades que a professora manda para entregar)                       */
/* ----------------------------------------------------------------------------------------- */

function ActivityStatus({ item, late = false }: { item: ContentItem; late?: boolean }) {
  return item.submission ? (
    <Pill tone="success" icon={CheckCircle2}>
      Entregue
    </Pill>
  ) : late ? (
    <Pill tone="warning">Atrasada</Pill>
  ) : (
    <Pill tone="orange">A fazer</Pill>
  );
}

function Section({ title, list, today }: { title?: string; list: ContentItem[]; today: string }) {
  if (list.length === 0) return null;
  return (
      <section className="mb-9" aria-label={title ?? "Tarefas"}>
        {title && <h2 className="mb-4 font-sans text-[1.05rem] font-semibold text-midnight">{title}</h2>}
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {list.map((a) => (
            <Card key={a.id} as="article" className="group relative flex min-h-44 flex-col">
              <div className="flex items-start justify-between gap-3">
                <IconTile icon={ClipboardList} tone="orange" />
                <ActivityStatus item={a} late={isLate(a, today)} />
              </div>
              <h3 className="mt-4 font-serif text-[1.15rem] font-semibold leading-snug text-midnight">
                <Link href={S.task(a.id)} className="outline-none after:absolute after:inset-0 after:rounded-box hover:text-purple focus-visible:after:outline-2 focus-visible:after:outline-purple">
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
                <OpenCue label={a.submission ? "Ver" : "Fazer"} />
              </div>
            </Card>
          ))}
        </div>
      </section>
    );
}

type TaskFilter = "todas" | "pendentes" | "concluidas" | "atrasadas";
const taskTabs: { id: TaskFilter; label: string }[] = [
  { id: "todas", label: "Todas" },
  { id: "pendentes", label: "Pendentes" },
  { id: "concluidas", label: "Concluídas" },
  { id: "atrasadas", label: "Atrasadas" },
];
const isLate = (a: ContentItem, today: string) => !a.submission && a.dueOn !== null && a.dueOn < today;

export async function StudentActivities({ filter }: { filter?: string }) {
  const session = await requireRole("student");
  const items = await listMyActivities(session.studentId);
  const today = localDate(Date.now());
  const active = taskTabs.find((t) => t.id === filter)?.id ?? "todas";
  const pick = (f: TaskFilter) =>
    items.filter((i) => (f === "todas" ? true : f === "pendentes" ? !i.submission : f === "concluidas" ? Boolean(i.submission) : isLate(i, today)));
  const list = pick(active);

  return (
    <>
      <PageHeader title="Minhas tarefas" description="Visualize e conclua suas tarefas." />
      <nav aria-label="Filtrar tarefas" className="no-scrollbar mb-7 flex gap-1.5 overflow-x-auto pb-1">
        {taskTabs.map((t) => (
          <Link
            key={t.id}
            href={t.id === "todas" ? S.tasks : `${S.tasks}?filtro=${t.id}`}
            aria-current={active === t.id ? "page" : undefined}
            className={cn(
              "inline-flex h-10 shrink-0 items-center gap-2 rounded-full px-5 text-[0.84rem] font-semibold shadow-card transition-colors",
              active === t.id ? "bg-midnight text-snow" : "bg-card text-midnight hover:bg-surface",
            )}
          >
            {t.label}
            <span className={cn("text-[0.72rem]", active === t.id ? "text-snow/70" : "text-muted")}>{pick(t.id).length}</span>
          </Link>
        ))}
      </nav>
      {list.length === 0 ? (
        <EmptyState
          icon={ClipboardList}
          title="Nenhuma tarefa encontrada"
          description={items.length === 0 ? "Quando a Vanessa mandar uma tarefa, ela aparece aqui." : "Nenhuma tarefa neste filtro."}
        />
      ) : active === "todas" ? (
        <>
          <Section title="A fazer" list={list.filter((i) => !i.submission)} today={today} />
          <Section title="Já entregues" list={list.filter((i) => i.submission)} today={today} />
        </>
      ) : (
        <Section list={list} today={today} />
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
      <Link href={S.tasks} className="mb-5 inline-flex items-center gap-1.5 text-[0.84rem] font-semibold text-purple hover:text-purple-deep">
        <ArrowLeft aria-hidden className="size-4" />
        Tarefas
      </Link>

      <div className="mb-7 max-w-3xl">
        <div className="mb-2 flex flex-wrap items-center gap-3">
          <p className="text-[0.78rem] font-semibold text-purple">Tarefa</p>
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
