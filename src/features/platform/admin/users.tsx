import { KeyRound, UserX, Users } from "lucide-react";
import { EmptyState } from "@/components/feedback";
import { messages } from "@/config/messages";
import { ago, dateTimeBR } from "@/lib/format";
import type { AdminStudent, AdminUser } from "@/server/repositories/admin";
import { Card, CardHeader, PageHeader, Pill, Table, Td, Th } from "../components/ui";
import { roleLabel } from "./labels";
import { StatCard } from "./ui";

/** Contas e acessos (somente leitura). Criação de contas e convites seguem pausados nesta etapa. */
export function AdminUsersView({ users, students, signedIn30d }: { users: AdminUser[]; students: AdminStudent[]; signedIn30d: number }) {
  const withoutAccount = students.filter((s) => !s.has_account);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Acessos"
        description="Quem tem conta na plataforma, com qual papel e quando entrou pela última vez. As contas só são criadas por convite; nenhum convite foi enviado a alunos até agora."
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard icon={Users} label="Contas" value={users.length} hint={`${users.filter((u) => u.role === "admin").length} de administração técnica`} />
        <StatCard icon={KeyRound} tone="success" label="Entraram nos últimos 30 dias" value={signedIn30d} />
        <StatCard icon={UserX} tone="orange" label="Alunos sem conta" value={withoutAccount.length} hint="Cadastrados, aguardando e-mail e convite." />
      </div>

      <Card>
        <CardHeader title="Contas" icon={KeyRound} />
        <Table className="[&_table]:min-w-[820px]">
          <thead>
            <tr>
              <Th>Pessoa</Th>
              <Th>Papel</Th>
              <Th>Vínculo com aluno</Th>
              <Th>Criada em</Th>
              <Th>Último acesso</Th>
            </tr>
          </thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id} className="hover:bg-snow/60">
                <Td>
                  <span className="block font-semibold text-midnight">{u.full_name || "—"}</span>
                  <span className="text-[0.74rem] text-muted">{u.email}{u.email_confirmed ? "" : " · e-mail não confirmado"}</span>
                </Td>
                <Td>
                  <span className="flex flex-wrap gap-1.5">
                    <Pill tone={u.role === "teacher" ? "orange" : u.role === "admin" ? "dark" : "purple"}>{roleLabel[u.role]}</Pill>
                  </span>
                </Td>
                <Td className="text-muted">{u.student_name ?? "Sem cadastro de aluno"}</Td>
                <Td className="text-muted">{dateTimeBR(u.created_at)}</Td>
                <Td className="text-muted">
                  {u.last_sign_in_at ? `${dateTimeBR(u.last_sign_in_at)} · ${ago(u.last_sign_in_at)}` : "Nunca entrou"}
                </Td>
              </tr>
            ))}
          </tbody>
        </Table>
      </Card>

      <Card>
        <CardHeader title="Alunos sem conta" icon={UserX} description="Cadastros existentes que ainda não têm acesso. Só o estado do cadastro aparece aqui." />
        {withoutAccount.length === 0 ? (
          <EmptyState size="inline" icon={Users} title={messages.empty.accounts.title} description={messages.empty.accounts.description} />
        ) : (
          <ul className="grid gap-x-6 gap-y-2 sm:grid-cols-2 xl:grid-cols-3">
            {withoutAccount.map((s) => (
              <li key={s.id} className="flex items-center justify-between gap-3 border-b border-hairline py-2 text-[0.86rem]">
                <span className="truncate font-medium text-midnight">{s.full_name}</span>
                <Pill tone={s.email ? "success" : "warning"}>{s.email ? "com e-mail" : "sem e-mail"}</Pill>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
