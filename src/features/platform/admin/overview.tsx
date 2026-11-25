import Link from "next/link";
import {
  CircleAlert,
  KeyRound,
  Layers,
  MessagesSquare,
  Users,
} from "lucide-react";
import { routes } from "@/config/routes";
import { productionKindLabel, type ProductionKind } from "@/domain/types";
import { dateTimeBR, int } from "@/lib/format";
import type { AdminOverview, AdminReviewUsage } from "@/server/repositories/admin";
import { Card, CardHeader, CardLink, PageHeader } from "../components/ui";
import { BarList, Check, StatCard } from "./ui";

const a = routes.platform.admin;

/** Dashboard geral: o que dá para medir de verdade hoje, o que está zerado e o que precisa de atenção. */
export function AdminOverviewView({ data, review = null }: { data: AdminOverview; review?: AdminReviewUsage | null }) {
  const { students: st, users: us } = data;
  const kinds = (Object.entries(data.productions_by_kind) as [ProductionKind, number][])
    .map(([kind, value]) => ({ label: productionKindLabel[kind] ?? kind, value }))
    .sort((x, y) => y.value - x.value);

  const attention = [
    { ok: st.without_email === 0, text: `${st.without_email} de ${st.total} alunos sem e-mail cadastrado (necessário para criar o acesso).` },
    { ok: st.without_surname === 0, text: `${st.without_surname} alunos só com o primeiro nome (falta o sobrenome).` },
    { ok: st.without_goal === 0, text: `${st.without_goal} alunos sem objetivo registrado.` },
    { ok: data.consents.minors_without === 0, text: `${data.consents.minors_without} menores de idade sem consentimento do responsável registrado.` },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Administração"
        description="Visão técnica e operacional da plataforma. O acompanhamento pedagógico individual fica na área da professora."
        eyebrow={`Atualizado em ${dateTimeBR(data.generated_at)}`}
      />

      <section aria-label="Resumo" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <StatCard icon={Users} label="Alunos cadastrados" value={int(st.total)} hint={`${st.active} ativos · ${st.paused} pausados · ${st.ended} encerrados`} action={<Link href={a.students} className="rounded text-[0.72rem] font-semibold text-purple hover:underline">Ver todos os alunos</Link>} />
        <StatCard icon={KeyRound} tone="success" label="Com acesso à plataforma" value={`${st.with_account} de ${st.total}`} hint={`${us.total} contas no total · ${us.signed_in_30d} entraram nos últimos 30 dias`} />
        <StatCard
          icon={Layers}
          label="Revisão espaçada"
          value={review ? `${int(review.active_cards)} cartões` : "Migração pendente"}
          hint={review ? `${review.students_with_cards} aluno(s) com cartões · ${review.attempts_30d} respostas em 30 dias${review.attempts_30d ? ` (${Math.round((review.good_30d / review.attempts_30d) * 100)}% lembradas)` : ""}` : "Aplicar 20261201000000_revisao_espacada.sql para ativar."}
        />
      </section>

      <div className="space-y-6">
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

    </div>
  );
}
