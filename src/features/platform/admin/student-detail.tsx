import Link from "next/link";
import { Activity, ArrowLeft, ClipboardCheck, KeyRound, Lock, PenLine, UserRound } from "lucide-react";
import { routes } from "@/config/routes";
import { productionKindLabel, studentStatusLabel, type ProductionKind } from "@/domain/types";
import { ago, dateBR, dateTimeBR, int } from "@/lib/format";
import type { AdminStudent } from "@/server/repositories/admin";
import { Card, CardHeader, PageHeader, Pill } from "../components/ui";
import { completeness } from "./completeness";
import { BarList, Check, MonthlyBars, Split } from "./ui";

/**
 * Ficha do aluno para a ADMINISTRAÇÃO: estado do cadastro, acesso e atividade, só em números e
 * datas. O texto das produções e as anotações da professora não são lidos aqui (ficam na área
 * dela). Isso segue o princípio "medir o percurso sem vigiar o aluno".
 */
export function AdminStudentDetail({ student: s }: { student: AdminStudent }) {
  const c = completeness(s);
  const kinds = (Object.entries(s.by_kind) as [ProductionKind, number][]).map(([kind, value]) => ({ label: productionKindLabel[kind] ?? kind, value }));

  return (
    <div className="space-y-6">
      <Link href={routes.platform.admin.students} className="inline-flex items-center gap-1.5 rounded-md text-[0.82rem] font-semibold text-purple hover:text-purple-deep">
        <ArrowLeft aria-hidden className="size-4" />
        Todos os alunos
      </Link>

      <PageHeader
        title={s.full_name}
        description={s.email ?? "Sem e-mail cadastrado"}
        eyebrow={
          <span className="flex flex-wrap items-center gap-2">
            <Pill tone={s.status === "active" ? "success" : "neutral"}>{studentStatusLabel[s.status]}</Pill>
            {s.has_account ? <Pill tone="success" icon={KeyRound}>Tem conta</Pill> : <Pill>Sem conta</Pill>}
            {s.is_minor && <Pill tone="orange">Menor de idade</Pill>}
          </span>
        }
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <Card>
          <CardHeader title="Acesso" icon={KeyRound} />
          <dl className="space-y-3 text-[0.88rem]">
            <Row label="Conta" value={s.has_account ? "Criada" : "Ainda não criada"} />
            <Row label="Conta criada em" value={s.account_created_at ? dateTimeBR(s.account_created_at) : "—"} />
            <Row label="Último acesso" value={s.has_account ? `${dateTimeBR(s.last_sign_in_at)}${s.last_sign_in_at ? ` (${ago(s.last_sign_in_at)})` : ""}` : "—"} />
            <Row label="Aluno desde" value={dateBR(s.started_on)} />
          </dl>
        </Card>

        <Card>
          <CardHeader title="Atividade" icon={Activity} />
          <dl className="space-y-3 text-[0.88rem]">
            <Row label="Encontros" value={`${int(s.sessions)} (${s.sessions_30d} nos últimos 30 dias)`} />
            <Row label="Último encontro" value={s.last_session_on ? `${dateBR(s.last_session_on)} · ${ago(s.last_session_on)}` : "Nenhum"} />
            <Row label="Produções" value={`${int(s.productions)} (${s.productions_by_student} registradas pelo próprio aluno)`} />
            <Row label="Palavras produzidas" value={int(s.words)} />
          </dl>
        </Card>

        <Card>
          <CardHeader title="Cadastro" icon={ClipboardCheck} description={`${c.done} de ${c.total} itens preenchidos.`} />
          <ul className="space-y-2.5">
            {c.checks.map((item) => (
              <Check key={item.label} ok={item.ok}>
                {item.label}
              </Check>
            ))}
          </ul>
        </Card>
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <Card>
          <CardHeader title="Encontros e produções por mês" icon={Activity} description="Últimos 12 meses." />
          <MonthlyBars data={s.monthly} />
        </Card>
        <div className="space-y-6">
          <Card>
            <CardHeader title="Publicação" icon={PenLine} />
            <div className="space-y-5">
              <Split label="Encontros" done={s.sessions_published} total={s.sessions} doneLabel="publicados" restLabel="em rascunho" />
              <Split label="Produções" done={s.productions_published} total={s.productions} doneLabel="publicadas" restLabel="em rascunho" />
            </div>
          </Card>
          <Card>
            <CardHeader title="Produções por tipo" icon={UserRound} />
            <BarList items={kinds} empty="Nenhuma produção." />
          </Card>
        </div>
      </div>

      <Card className="flex items-start gap-3">
        <Lock aria-hidden className="mt-0.5 size-5 shrink-0 text-purple" />
        <p className="text-[0.86rem] leading-relaxed text-muted">
          A professora tem {s.notes} {s.notes === 1 ? "observação privada" : "observações privadas"} sobre este aluno. O conteúdo delas e o texto das produções
          são visíveis apenas para a professora e para o próprio aluno (o que for publicado).
        </p>
      </Card>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-[0.74rem] font-semibold uppercase tracking-[0.08em] text-muted">{label}</dt>
      <dd className="mt-0.5 text-ink">{value}</dd>
    </div>
  );
}
