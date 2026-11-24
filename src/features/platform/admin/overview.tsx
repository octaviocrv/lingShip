import Link from "next/link";
import {
  Activity,
  BookOpen,
  CalendarCheck2,
  CircleAlert,
  FileClock,
  Files,
  KeyRound,
  LifeBuoy,
  MessagesSquare,
  PenLine,
  SearchX,
  ShieldCheck,
  ShoppingBag,
  Users,
  Wallet,
} from "lucide-react";
import { EmptyState } from "@/components/feedback";
import { messages } from "@/config/messages";
import { routes } from "@/config/routes";
import { productionKindLabel, type ProductionKind } from "@/domain/types";
import { ago, dateBR, dateTimeBR, int } from "@/lib/format";
import type { AdminOverview, AuditEvent } from "@/server/repositories/admin";
import { Card, CardHeader, CardLink, PageHeader } from "../components/ui";
import { BarList, Check, MonthlyBars, PendingMetric, Split, StatCard } from "./ui";
import { actionLabel, entityLabel } from "./labels";

const a = routes.platform.admin;

/** Dashboard geral: o que dá para medir de verdade hoje, o que está zerado e o que precisa de atenção. */
export function AdminOverviewView({ data, recent }: { data: AdminOverview; recent: AuditEvent[] }) {
  const { students: st, sessions: se, productions: pr, users: us } = data;
  const items = se.total + pr.total;
  const published = se.published + pr.published;
  const kinds = (Object.entries(data.productions_by_kind) as [ProductionKind, number][])
    .map(([kind, value]) => ({ label: productionKindLabel[kind] ?? kind, value }))
    .sort((x, y) => y.value - x.value);

  const attention = [
    { ok: st.without_email === 0, text: `${st.without_email} de ${st.total} alunos sem e-mail cadastrado (necessário para criar o acesso).` },
    { ok: st.without_surname === 0, text: `${st.without_surname} alunos só com o primeiro nome (falta o sobrenome).` },
    { ok: st.without_goal === 0, text: `${st.without_goal} alunos sem objetivo registrado.` },
    { ok: data.consents.minors_without === 0, text: `${data.consents.minors_without} menores de idade sem consentimento do responsável registrado.` },
    { ok: published === items, text: `${items - published} itens em rascunho aguardando revisão e publicação da professora.` },
    { ok: data.students_stale === 0, text: `${data.students_stale} alunos ativos sem encontro registrado nos últimos 30 dias.` },
    { ok: pr.undated === 0, text: `${pr.undated} produções sem data (conteúdo antigo sem data de origem).` },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Administração"
        description="Visão técnica e operacional da plataforma. Aqui há só números e metadados: o conteúdo escrito pelos alunos e as anotações da professora não aparecem nesta área."
        eyebrow={`Atualizado em ${dateTimeBR(data.generated_at)}`}
      />

      <section aria-label="Resumo" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon={Users} label="Alunos cadastrados" value={int(st.total)} hint={`${st.active} ativos · ${st.paused} pausados · ${st.ended} encerrados`} />
        <StatCard icon={KeyRound} tone="success" label="Com acesso à plataforma" value={`${st.with_account} de ${st.total}`} hint={`${us.total} contas no total · ${us.signed_in_30d} entraram nos últimos 30 dias`} />
        <StatCard icon={CalendarCheck2} tone="orange" label="Encontros registrados" value={int(se.total)} hint={se.total ? `${se.last_30d} nos últimos 30 dias · último em ${dateBR(se.last_on)}` : "Nenhum encontro registrado."} />
        <StatCard icon={PenLine} tone="coral" label="Produções dos alunos" value={int(pr.total)} hint={`${int(pr.words)} palavras · ${pr.last_30d} nos últimos 30 dias`} />
      </section>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <Card>
          <CardHeader title="Encontros e produções por mês" icon={Activity} description="Últimos 12 meses, pela data do encontro ou da produção." />
          <MonthlyBars data={data.monthly} />
        </Card>
        <Card>
          <CardHeader title="Publicação" icon={FileClock} description="O aluno só vê o que a professora publicou." />
          <div className="space-y-5">
            <Split label="Encontros" done={se.published} total={se.total} doneLabel="publicados" restLabel="em rascunho" />
            <Split label="Produções" done={pr.published} total={pr.total} doneLabel="publicadas" restLabel="em rascunho" />
          </div>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="Pontos de atenção" icon={CircleAlert} description="O que precisa de uma decisão ou de um dado antes de abrir para os alunos." action={<CardLink href={a.students}>Ver alunos</CardLink>} />
          <ul className="space-y-3">
            {attention.map((item) => (
              <Check key={item.text} ok={item.ok}>
                {item.text}
              </Check>
            ))}
          </ul>
        </Card>
        <Card>
          <CardHeader title="Produções por tipo" icon={MessagesSquare} description="Como as produções se dividem (tipo da atividade)." />
          <BarList items={kinds} />
        </Card>
      </div>

      <section aria-labelledby="zerados">
        <div className="mb-4">
          <h2 id="zerados" className="font-serif text-[1.3rem] font-semibold text-midnight">
            Operação e conteúdo
          </h2>
          <p className="mt-1 max-w-3xl text-[0.86rem] leading-relaxed text-muted">
            Indicadores previstos nos documentos do projeto. Aparecem zerados até o módulo correspondente ser conectado; nenhum valor é simulado.
          </p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <PendingMetric icon={Wallet} label="Receita" prefix="R$ " source="pagamentos (fora do MVP)" />
          <PendingMetric icon={ShoppingBag} label="Novas matrículas" source="cursos e matrículas" />
          <PendingMetric icon={BookOpen} label="Conversas assistidas" source="catálogo de conversas" />
          <PendingMetric icon={SearchX} label="Buscas sem resultado" source="busca no acervo" />
          <PendingMetric icon={LifeBuoy} label="Pedidos de suporte" source="canal de suporte" />
          <PendingMetric icon={Files} real label="Materiais publicados" source={`${data.materials.total} cadastrados; a tela de materiais ainda não está conectada.`} />
          <PendingMetric icon={PenLine} real label="Entregas de exercícios" source={`${data.assignments.total} tarefas e ${data.submissions.total} entregas no banco.`} />
          <PendingMetric icon={ShieldCheck} real label="Consentimentos registrados" source={`${data.consents.granted} ativos; o registro pela professora ainda não tem tela.`} />
        </div>
      </section>

      <Card>
        <CardHeader title="Atividade recente" icon={Activity} description="Últimas alterações em dados de alunos." action={<CardLink href={a.activity}>Ver tudo</CardLink>} />
        {recent.length === 0 ? (
          <EmptyState size="inline" icon={Activity} title={messages.empty.activity.title} description={messages.empty.activity.description} />
        ) : (
          <ul className="divide-y divide-hairline">
            {recent.map((event) => (
              <li key={event.id} className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 py-2.5 text-[0.86rem]">
                <span className="w-36 shrink-0 text-[0.78rem] tabular-nums text-muted">{dateTimeBR(event.at)}</span>
                <span className="text-midnight">
                  <strong className="font-semibold">{actionLabel[event.action]}</strong> {entityLabel[event.entity] ?? event.entity}
                  {event.student_name ? ` de ${event.student_name}` : ""}
                </span>
                <span className="text-muted">por {event.actor_name} · {ago(event.at)}</span>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <p className="text-[0.78rem] text-muted">
        Navegue pelas outras áreas no menu: <Link className="font-semibold text-purple hover:underline" href={a.students}>Alunos</Link>,{" "}
        <Link className="font-semibold text-purple hover:underline" href={a.users}>Acessos</Link>,{" "}
        <Link className="font-semibold text-purple hover:underline" href={a.content}>Conteúdo e uso</Link>,{" "}
        <Link className="font-semibold text-purple hover:underline" href={a.system}>Sistema</Link>.
      </p>
    </div>
  );
}
