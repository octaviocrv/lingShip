import { Database, UsersRound } from "lucide-react";
import type { SecurityReport } from "@/server/repositories/admin";
import { Card, CardHeader, PageHeader, Pill, Table, Td, Th } from "../components/ui";
import { StatePill } from "./ui";

type Props = {
  security: SecurityReport;
};

/** Permissões exibidas no produto após concentrar a gestão na conta da professora. */
const matrix: { what: string; student: boolean | string; teacher: boolean | string }[] = [
  { what: "Próprio percurso publicado", student: true, teacher: true },
  { what: "Conteúdo dos alunos e observações privadas", student: false, teacher: true },
  { what: "Cursos e materiais", student: "Somente publicados para ele", teacher: true },
  { what: "Cadastros e convites", student: false, teacher: true },
  { what: "Financeiro", student: false, teacher: "Somente a titular financeira" },
  { what: "Segurança da plataforma", student: false, teacher: true },
];

const cell = (v: boolean | string) => (v === true ? <Pill tone="success">Sim</Pill> : v === false ? <Pill>Não</Pill> : <Pill tone="purple">{v}</Pill>);

export function AdminSystemView({ security }: Props) {
  return (
    <div className="space-y-6">
      <PageHeader title="Sistema" description="Permissões e estrutura do banco da plataforma." />

      <Card>
        <CardHeader title="Tabelas e políticas de acesso" icon={Database} description="Cada tabela com dados de pessoas precisa de RLS ligado e ao menos uma política." />
        <Table className="[&_table]:min-w-[560px]">
          <thead>
            <tr>
              <Th>Tabela</Th>
              <Th>RLS</Th>
              <Th className="text-right">Políticas</Th>
            </tr>
          </thead>
          <tbody>
            {security.tables.map((t) => (
              <tr key={t.name}>
                <Td className="font-mono text-[0.82rem] text-midnight">{t.name}</Td>
                <Td><StatePill ok={t.rls} yes="Ligado" no="Desligado" /></Td>
                <Td className="text-right tabular-nums">{t.policies}</Td>
              </tr>
            ))}
          </tbody>
        </Table>
        <p className="mt-4 text-[0.76rem] text-muted">Migrações aplicadas: {security.migrations.join(", ") || "nenhuma registrada"}.</p>
      </Card>

      <Card>
        <CardHeader title="Quem enxerga o quê" icon={UsersRound} description="A gestão fica na conta da professora. O aluno acessa apenas o próprio conteúdo." />
        <Table className="[&_table]:min-w-[680px]">
          <thead>
            <tr>
              <Th>Informação ou ação</Th>
              <Th>Aluno</Th>
              <Th>Professora</Th>
            </tr>
          </thead>
          <tbody>
            {matrix.map((row) => (
              <tr key={row.what}>
                <Td className="font-medium text-midnight">{row.what}</Td>
                <Td>{cell(row.student)}</Td>
                <Td>{cell(row.teacher)}</Td>
              </tr>
            ))}
          </tbody>
        </Table>
      </Card>
    </div>
  );
}
