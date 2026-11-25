import Link from "next/link";
import { ArrowLeft, ClipboardCheck, KeyRound, Lock } from "lucide-react";
import { routes } from "@/config/routes";
import { studentStatusLabel } from "@/domain/types";
import { ago, dateBR, dateTimeBR } from "@/lib/format";
import type { AdminStudent } from "@/server/repositories/admin";
import { Card, CardHeader, PageHeader, Pill } from "../components/ui";
import { completeness } from "./completeness";
import { Check } from "./ui";

/**
 * Ficha do aluno para a ADMINISTRAÇÃO: apenas cadastro e acesso. O acompanhamento pedagógico
 * (encontros, produções e publicação) pertence à área da professora.
 */
export function AdminStudentDetail({ student: s }: { student: AdminStudent }) {
  const c = completeness(s);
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

      <div className="grid gap-6 lg:grid-cols-2">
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

      <Card className="flex items-start gap-3">
        <Lock aria-hidden className="mt-0.5 size-5 shrink-0 text-purple" />
        <p className="text-[0.86rem] leading-relaxed text-muted">
          As informações de acompanhamento pedagógico deste aluno ficam somente na área da professora. O conteúdo das observações e das produções não aparece nesta área técnica.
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
