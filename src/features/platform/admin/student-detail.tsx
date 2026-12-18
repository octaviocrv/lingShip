import Link from "next/link";
import { ArrowLeft, ClipboardCheck, KeyRound, Lock } from "lucide-react";
import { routes } from "@/config/routes";
import { studentStatusLabel } from "@/domain/types";
import { ago, dateBR, dateTimeBR, initialsOf } from "@/lib/format";
import type { AdminStudent } from "@/server/repositories/admin";
import { Avatar, Card, CardHeader, DetailRow, PageHeader, Pill } from "../components/ui";
import { completeness } from "./completeness";
import { Check } from "./ui";

/**
 * Cadastro e acesso do aluno, dentro do painel da professora.
 */
export function AdminStudentDetail({ student: s, photo }: { student: AdminStudent; photo?: string }) {
  const c = completeness(s);
  return (
    <div className="space-y-6">
      <Link href={routes.platform.management.students} className="inline-flex items-center gap-1.5 rounded-md text-[0.82rem] font-semibold text-purple hover:text-purple-deep">
        <ArrowLeft aria-hidden className="size-4" />
        Voltar para cadastros e acessos
      </Link>

      <PageHeader
        title={<span className="flex items-center gap-3"><Avatar src={photo} initials={initialsOf(s.full_name)} alt={photo ? s.full_name : undefined} />{s.full_name}</span>}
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
            <DetailRow label="Conta" value={s.has_account ? "Criada" : "Ainda não criada"} />
            <DetailRow label="Conta criada em" value={s.account_created_at ? dateTimeBR(s.account_created_at) : "—"} />
            <DetailRow label="Último acesso" value={s.has_account ? `${dateTimeBR(s.last_sign_in_at)}${s.last_sign_in_at ? ` (${ago(s.last_sign_in_at)})` : ""}` : "—"} />
            <DetailRow label="Aluno desde" value={dateBR(s.started_on)} />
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
          Esta ficha reúne os dados de cadastro e acesso. Cursos e conteúdos ficam nas demais áreas da professora.
        </p>
      </Card>
    </div>
  );
}
