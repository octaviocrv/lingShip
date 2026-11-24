import { BookOpen, Boxes, ClipboardList, FolderOpen, Layers, PenLine } from "lucide-react";
import { productionKindLabel, type ProductionKind } from "@/domain/types";
import { int } from "@/lib/format";
import type { AdminOverview } from "@/server/repositories/admin";
import { Card, CardHeader, PageHeader, Pill } from "../components/ui";
import { dependencyLabel, pendingModules } from "../pending/modules";
import { BarList, MonthlyBars, PendingMetric, Split, StatCard } from "./ui";

const sourceLabel = { import: "Importadas dos arquivos de acompanhamento", student: "Registradas pelo próprio aluno", teacher: "Registradas pela professora" } as const;

/** Conteúdo e uso: o que existe, de onde veio, quanto está publicado e o que ainda não está conectado. */
export function AdminContentView({ data }: { data: AdminOverview }) {
  const { productions: pr, sessions: se } = data;
  const kinds = (Object.entries(data.productions_by_kind) as [ProductionKind, number][]).map(([kind, value]) => ({ label: productionKindLabel[kind] ?? kind, value }));
  const sources = (Object.entries(data.productions_by_source) as [keyof typeof sourceLabel, number][]).map(([k, value]) => ({ label: sourceLabel[k] ?? k, value }));
  const avgWords = pr.total ? Math.round(pr.words / pr.total) : 0;

  const pending = Object.values(pendingModules);

  return (
    <div className="space-y-6">
      <PageHeader title="Conteúdo e uso" description="O que a plataforma já guarda, de onde veio e o que falta conectar. Sem ler o texto dos alunos." />

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-label="Resumo do conteúdo">
        <StatCard icon={PenLine} label="Produções" value={int(pr.total)} hint={`${pr.published} publicadas · ${pr.draft} em rascunho`} />
        <StatCard icon={Layers} tone="orange" label="Palavras produzidas" value={int(pr.words)} hint={pr.total ? `Média de ${avgWords} palavras por produção.` : undefined} />
        <StatCard icon={BookOpen} tone="success" label="Encontros" value={int(se.total)} hint={`${se.published} publicados · ${se.draft} em rascunho`} />
        <StatCard icon={Boxes} tone="coral" label="Produções com encontro" value={`${pr.with_session} de ${pr.total}`} hint={`${pr.undated} sem data de origem.`} />
      </section>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <Card>
          <CardHeader title="Encontros e produções por mês" icon={Layers} />
          <MonthlyBars data={data.monthly} />
        </Card>
        <Card>
          <CardHeader title="Publicação" />
          <div className="space-y-5">
            <Split label="Encontros" done={se.published} total={se.total} doneLabel="publicados" restLabel="em rascunho" />
            <Split label="Produções" done={pr.published} total={pr.total} doneLabel="publicadas" restLabel="em rascunho" />
          </div>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="Por tipo de atividade" />
          <BarList items={kinds} />
        </Card>
        <Card>
          <CardHeader title="Por origem" description="Quem registrou cada produção." />
          <BarList items={sources} />
        </Card>
      </div>

      <section aria-labelledby="mod-zero">
        <h2 id="mod-zero" className="mb-4 font-serif text-[1.3rem] font-semibold text-midnight">
          Materiais, tarefas e entregas
        </h2>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <PendingMetric icon={FolderOpen} real label="Materiais" source={`${data.materials.total} cadastrados.`} />
          <PendingMetric icon={ClipboardList} real label="Tarefas publicadas" source={`${data.assignments.published} de ${data.assignments.total}.`} />
          <PendingMetric icon={PenLine} real label="Entregas dos alunos" source={`${data.submissions.pending} aguardando correção.`} />
          <PendingMetric icon={BookOpen} label="Conversas assistidas" source="catálogo de conversas" />
        </div>
      </section>

      <Card>
        <CardHeader
          title="Módulos ainda não conectados"
          icon={Boxes}
          description="Com dados reais ligados, estas telas mostram “Em breve” para o aluno e para a professora. A coluna à direita diz do que cada uma depende."
        />
        <ul className="divide-y divide-hairline">
          {pending.map((m) => (
            <li key={m.title + m.dependsOn.join()} className="flex flex-wrap items-start justify-between gap-x-6 gap-y-2 py-3">
              <span className="text-[0.88rem] font-semibold text-midnight">{m.title}</span>
              <span className="flex max-w-xl flex-wrap justify-end gap-1.5">
                {m.dependsOn.map((d) => (
                  <Pill key={d}>{dependencyLabel[d]}</Pill>
                ))}
              </span>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
