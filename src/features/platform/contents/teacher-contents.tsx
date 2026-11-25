import Link from "next/link";
import { CheckCircle2, ClipboardList, FolderOpen, Library, Paperclip, Pencil, Users } from "lucide-react";
import { routes } from "@/config/routes";
import { EmptyState, Notice } from "@/components/feedback";
import { cn } from "@/lib/cn";
import { contentTypeLabel, type ContentItem } from "@/domain/types";
import { listContents } from "@/server/repositories/contents";
import { Card, IconTile, OpenCue, PageHeader, Pill } from "../components/ui";
import { NewContent } from "./new-content-form";

type Filter = "todos" | "material" | "atividade";

const tabs: { id: Filter; label: string }[] = [
  { id: "todos", label: "Todos" },
  { id: "material", label: "Materiais" },
  { id: "atividade", label: "Tarefas" },
];

const matches = (item: ContentItem, filter: Filter) =>
  filter === "todos" || (filter === "material" ? item.type === "material" : item.type === "activity");

export const ContentStatusPill = ({ status }: { status: ContentItem["status"] }) =>
  status === "published" ? (
    <Pill tone="success" icon={CheckCircle2}>
      Publicado
    </Pill>
  ) : (
    <Pill tone="warning" icon={Pencil}>
      Rascunho
    </Pill>
  );

/** Conteúdos da professora: materiais e atividades para todos os alunos, separados por abas. */
export async function TeacherContents({ filter, query }: { filter: Filter; query: string }) {
  const all = await listContents();
  const q = query.trim().toLowerCase();
  const searched = q ? all.filter((i) => i.title.toLowerCase().includes(q)) : all;
  const items = searched.filter((i) => matches(i, filter));
  const count = (f: Filter) => searched.filter((i) => matches(i, f)).length;

  return (
    <>
      <PageHeader
        title="Conteúdos"
        description="Materiais e tarefas para todos os alunos. Nascem como rascunho."
        actions={<NewContent />}
      />

      <Notice tone="info" className="mb-6" title="Tarefas e Treinamentos agora são separados">
        O que você cria aqui como tarefa aparece para o aluno em “Minhas tarefas”, para entregar. Os treinamentos de leitura, escuta, escrita, quiz e pronúncia vão aparecer em “Praticar” e ainda estão sendo pensados.
      </Notice>

      <nav aria-label="Filtrar por tipo" className="mb-7 inline-flex rounded-full bg-card p-1 shadow-card">
        {tabs.map((t) => {
          const params = new URLSearchParams();
          if (t.id !== "todos") params.set("tipo", t.id);
          if (q) params.set("q", query.trim());
          const href = `${routes.platform.teacher.contents}${params.size ? `?${params}` : ""}`;
          return (
            <Link
              key={t.id}
              href={href}
              aria-current={filter === t.id ? "page" : undefined}
              className={cn("inline-flex h-10 items-center gap-2 rounded-full px-5 text-[0.84rem] font-semibold transition-colors", filter === t.id ? "bg-midnight text-snow" : "text-ink hover:text-purple")}
            >
              {t.label}
              <span className={cn("text-[0.72rem]", filter === t.id ? "text-snow/70" : "text-muted")}>{count(t.id)}</span>
            </Link>
          );
        })}
      </nav>

      {items.length === 0 ? (
        <EmptyState
          icon={Library}
          title={q ? "Nada encontrado" : "Nenhum conteúdo ainda"}
          description={q ? "Tente outro termo de busca." : "Use “Novo conteúdo” para criar o primeiro material ou tarefa."}
        />
      ) : (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {items.map((item) => (
            <Card key={`${item.type}-${item.id}`} as="article" className="group relative flex min-h-48 flex-col">
              <div className="flex items-start justify-between gap-3">
                <IconTile icon={item.type === "material" ? FolderOpen : ClipboardList} tone={item.type === "material" ? "purple" : "orange"} />
                <ContentStatusPill status={item.status} />
              </div>
              <p className="mt-4 text-[0.74rem] font-semibold text-purple">{contentTypeLabel[item.type]}</p>
              <h2 className="mt-1 font-serif text-[1.15rem] font-semibold leading-snug text-midnight">
                <Link href={routes.platform.teacher.content(item.type, item.id)} className="outline-none after:absolute after:inset-0 after:rounded-box hover:text-purple focus-visible:after:outline-2 focus-visible:after:outline-purple">
                  {item.title}
                </Link>
              </h2>
              <p className="mt-auto flex flex-wrap gap-x-4 gap-y-1 pt-4 text-[0.78rem] text-muted">
                <span className="inline-flex items-center gap-1.5">
                  <Paperclip aria-hidden className="size-3.5" />
                  {item.attachments.length} {item.attachments.length === 1 ? "arquivo" : "arquivos"}
                </span>
                {item.type === "activity" && (
                  <span className="inline-flex items-center gap-1.5">
                    <Users aria-hidden className="size-3.5" />
                    {item.deliveries} {item.deliveries === 1 ? "entrega" : "entregas"}
                  </span>
                )}
                <span className="ml-auto"><OpenCue /></span>
              </p>
            </Card>
          ))}
        </div>
      )}
    </>
  );
}
