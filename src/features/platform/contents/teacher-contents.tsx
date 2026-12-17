import Link from "next/link";
import { BookOpen, Check, CheckCircle2, ChevronDown, Library, MoreHorizontal, Pencil, SquareCheck } from "lucide-react";
import { routes } from "@/config/routes";
import { EmptyState, Notice } from "@/components/feedback";
import { cn } from "@/lib/cn";
import { contentTypeLabel, type ContentItem } from "@/domain/types";
import { listAudienceStudents, listContents } from "@/server/repositories/contents";
import { agoWeeks } from "@/lib/format";
import { PageHeader, Pill } from "../components/ui";
import { Chip } from "../lessons/modal-ui";
import { NewContent, StartContent } from "./new-content-form";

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
  const [all, pickable] = await Promise.all([listContents(), listAudienceStudents()]);
  const nameOf = new Map(pickable.map((s) => [s.id, s.name]));
  const audienceText = (item: ContentItem) =>
    item.audience === "all" ? "Todos os alunos" : item.recipientIds.length === 1 ? (nameOf.get(item.recipientIds[0]) ?? "1 aluno") : `${item.recipientIds.length} alunos`;
  const q = query.trim().toLowerCase();
  const searched = q ? all.filter((i) => i.title.toLowerCase().includes(q)) : all;
  const items = searched.filter((i) => matches(i, filter));
  const count = (f: Filter) => searched.filter((i) => matches(i, f)).length;
  // rascunhos primeiro, depois os publicados; em cada grupo, o alterado mais recentemente no topo
  const byUpdate = (a: ContentItem, b: ContentItem) => b.updatedAt.localeCompare(a.updatedAt);
  const groups = [
    { label: "Rascunhos", rows: items.filter((i) => i.status !== "published").sort(byUpdate) },
    { label: "Publicados", rows: items.filter((i) => i.status === "published").sort(byUpdate) },
  ].filter((g) => g.rows.length > 0);

  return (
    <>
      <PageHeader
        title="Conteúdos"
        description="Materiais e tarefas para todos os alunos ou só para quem você escolher."
        actions={<NewContent initialStudents={pickable} initialType={filter === "atividade" ? "activity" : filter === "material" ? "material" : undefined} />}
      />

      <Notice tone="info" className="mb-6" title="Tarefas e Treinamentos agora são separados">
        O que você cria aqui como tarefa aparece para o aluno em “Minhas tarefas”, para entregar. Os treinamentos de leitura, escuta, escrita, quiz e pronúncia vão aparecer em “Praticar” e ainda estão sendo pensados.
      </Notice>

      <div className="mb-7 flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
        <nav aria-label="Filtrar por tipo" className="inline-flex rounded-full border border-hairline bg-card p-1">
          {tabs.map((t) => {
            const params = new URLSearchParams();
            if (t.id !== "todos") params.set("tipo", t.id);
            if (q) params.set("q", query.trim());
            const href = `${routes.platform.teacher.contents}${params.size ? `?${params}` : ""}`;
            const active = filter === t.id;
            return (
              <Link
                key={t.id}
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn("inline-flex h-10 items-center gap-2 rounded-full px-5 text-[0.84rem] font-semibold transition-colors", active ? "bg-midnight text-snow" : "text-ink hover:text-purple")}
              >
                {t.label}
                <span className={cn("grid h-5 min-w-5 place-items-center rounded-full px-1.5 text-[0.7rem] font-bold", active ? "bg-white/20 text-snow" : "bg-surface text-muted")}>{count(t.id)}</span>
              </Link>
            );
          })}
        </nav>
        {/* só o visual por enquanto: o filtro por status ainda não funciona */}
        <button type="button" aria-haspopup="listbox" className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-full border-[1.5px] border-[#8f84ab] bg-card px-5 text-[0.84rem] font-semibold text-midnight transition-colors hover:bg-snow">
          Status: todos
          <ChevronDown aria-hidden className="size-4" />
        </button>
      </div>

      {all.length === 0 && !q ? (
        <EmptyContents students={pickable} />
      ) : items.length === 0 ? (
        <EmptyState
          icon={Library}
          title={q ? "Nada encontrado" : "Nenhum conteúdo ainda"}
          description={q ? "Tente outro termo de busca." : "Use “Novo conteúdo” para criar o primeiro material ou tarefa."}
        />
      ) : (
        <div className="space-y-7">
          {groups.map(({ label, rows }) => (
            <section key={label} aria-label={`${label}, ${rows.length}`}>
              <div className="mb-3 flex items-center gap-3">
                <h2 className="text-[0.72rem] font-bold uppercase tracking-[0.1em] text-[#5a5370]">{label} · {rows.length}</h2>
                <span aria-hidden className="h-px flex-1 bg-[#e6e1f0]" />
              </div>
              <ul className="space-y-3">
                {rows.map((item) => (
                  <li key={`${item.type}-${item.id}`} className="flex items-center gap-4 rounded-[14px] border border-[#e6e1f0] bg-card p-3 pr-4">
                    <span aria-hidden className={cn("grid size-11 shrink-0 place-items-center rounded-[12px]", item.type === "material" ? "bg-[#ede7ff] text-[#5b2bd0]" : "bg-[#241b3a] text-white")}>
                      {item.type === "material" ? <BookOpen className="size-5" strokeWidth={1.9} /> : <SquareCheck className="size-5" strokeWidth={1.9} />}
                    </span>
                    <div className="min-w-0 flex-1">
                      <h3 className="truncate text-[0.98rem] font-semibold text-[#241b3a]">{item.title}</h3>
                      <p className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1.5">
                        <Chip tone="neutral">{contentTypeLabel[item.type]}</Chip>
                        <Chip tone="violet">{audienceText(item)}</Chip>
                        {item.status === "published" ? (
                          <Chip tone="green" icon={<Check aria-hidden className="size-3" strokeWidth={3} />}>Publicado</Chip>
                        ) : (
                          <Chip tone="amber" icon={<span aria-hidden className="size-1.5 rounded-full bg-[#c2410c]" />}>Rascunho</Chip>
                        )}
                        <span className="text-[0.78rem] text-[#5a5370]">
                          Atualizado {agoWeeks(item.updatedAt)}
                          {item.type === "activity" && item.deliveries > 0 && ` · ${item.deliveries} ${item.deliveries === 1 ? "entrega" : "entregas"}`}
                        </span>
                      </p>
                    </div>
                    <Link
                      href={item.studentId ? routes.platform.teacher.studentDetails(item.studentId, "materiais", item.id) : routes.platform.teacher.editContent(item.type, item.id)}
                      replace
                      scroll={false}
                      aria-haspopup="dialog"
                      className="inline-flex h-10 shrink-0 items-center rounded-full border-2 border-[#5b2bd0] bg-white px-5 text-[0.84rem] font-bold text-[#4c1fb0] transition-colors outline-none hover:bg-[#ede7ff] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#8b6be8]"
                    >
                      Editar<span className="sr-only">: {item.title}</span>
                    </Link>
                    {/* TODO: virar menu com mais ações (duplicar, publicar, excluir); por ora abre a edição, como o "…" da agenda */}
                    <Link
                      href={item.studentId ? routes.platform.teacher.studentDetails(item.studentId, "materiais", item.id) : routes.platform.teacher.editContent(item.type, item.id)}
                      replace
                      scroll={false}
                      aria-haspopup="dialog"
                      aria-label={`Mais ações: ${item.title}`}
                      className="grid size-11 shrink-0 place-items-center rounded-full text-[#5a5370] transition-colors outline-none hover:bg-[#ede7ff] hover:text-[#4c1fb0] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#8b6be8]"
                    >
                      <MoreHorizontal aria-hidden className="size-5" />
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </>
  );
}

const starters = [
  { icon: BookOpen, title: "Material", text: "Algo para o aluno estudar e consultar.", action: "Criar material", type: "material", dark: false },
  { icon: SquareCheck, title: "Tarefa", text: "Algo para o aluno entregar. Aparece em “Minhas tarefas”.", action: "Criar tarefa", type: "activity", dark: true },
] as const;

/** Estado vazio com os dois pontos de partida: cada botão abre o modal de criação já com o tipo escolhido. */
function EmptyContents({ students }: { students: Awaited<ReturnType<typeof listAudienceStudents>> }) {
  return (
    <section aria-labelledby="vazio-titulo" className="flex flex-col items-center rounded-box border border-hairline bg-card px-6 py-14 text-center shadow-card">
      <span aria-hidden className="grid size-[72px] place-items-center rounded-[18px] bg-surface text-purple">
        <Library className="size-8" strokeWidth={1.8} />
      </span>
      <h2 id="vazio-titulo" className="mt-6 text-[1.5rem] font-bold leading-tight text-midnight">Nenhum conteúdo ainda</h2>
      <p className="mt-2 max-w-md text-[0.95rem] leading-relaxed text-ink">Escolha por onde começar.</p>
      <div className="mt-8 grid w-full max-w-[720px] gap-4 sm:grid-cols-2">
        {starters.map(({ icon: Icon, title, text, action, type, dark }) => (
          <div key={title} className="flex flex-col items-start rounded-[16px] border border-[#e6e1f0] bg-[#faf8ff] p-5 text-left">
            <span aria-hidden className={cn("grid size-12 place-items-center rounded-[12px]", dark ? "bg-[#241b3a] text-white" : "bg-[#ede7ff] text-[#5b2bd0]")}>
              <Icon className="size-5" strokeWidth={1.9} />
            </span>
            <h3 className="mt-4 text-[1.1rem] font-bold text-midnight">{title}</h3>
            <p className="mt-1 text-[0.88rem] leading-snug text-ink">{text}</p>
            <div className="mt-auto pt-6"><StartContent type={type} initialStudents={students}>{action}</StartContent></div>
          </div>
        ))}
      </div>
    </section>
  );
}
