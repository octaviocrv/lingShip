import { Database, ListChecks, UsersRound } from "lucide-react";
import type { SecurityReport } from "@/server/repositories/admin";
import { Card, CardHeader, PageHeader, Pill, Table, Td, Th } from "../components/ui";
import { Check, StatePill } from "./ui";

type Props = {
  security: SecurityReport;
};

/** Quem enxerga o quê. Reflete as políticas RLS e as funções do banco (migrações 1 a 4). */
const matrix: { what: string; student: boolean | string; teacher: boolean | string; admin: boolean | string }[] = [
  { what: "Próprio percurso (encontros e produções publicados)", student: true, teacher: true, admin: "Só contagens" },
  { what: "Conteúdo escrito de todos os alunos", student: false, teacher: true, admin: false },
  { what: "Observações privadas da professora", student: false, teacher: true, admin: "Só a quantidade" },
  { what: "Cadastrar e acompanhar alunos", student: false, teacher: true, admin: "Cadastro e acesso" },
  { what: "Publicar aulas, materiais e produções", student: false, teacher: true, admin: false },
  { what: "Cartões de revisão (criar, pausar e ver respostas)", student: "Só revisar os próprios", teacher: true, admin: false },
  { what: "Cópia dos próprios dados (LGPD)", student: true, teacher: false, admin: false },
  { what: "Contas, convites e permissões", student: false, teacher: false, admin: true },
  { what: "Financeiro, vendas e faturamento", student: false, teacher: false, admin: true },
  { what: "Saúde e segurança da plataforma", student: false, teacher: false, admin: true },
];

const cell = (v: boolean | string) => (v === true ? <Pill tone="success">Sim</Pill> : v === false ? <Pill>Não</Pill> : <Pill tone="purple">{v}</Pill>);

export function AdminSystemView({ security }: Props) {
  return (
    <div className="space-y-6">
      <PageHeader title="Segurança e operação" description="Checklist das configurações que ainda precisam ser concluídas antes da abertura da plataforma." />

      <Card>
        <CardHeader title="A configurar (manual)" icon={ListChecks} description="Itens dos documentos do projeto que ainda exigem uma decisão ou configuração manual." />
          <ul className="space-y-3">
            <Check ok={false}>SMTP próprio para e-mails (convites e recuperação de senha). Sem ele, nenhum e-mail sai.</Check>
            <Check ok={false}>Backups automáticos e teste de restauração (depende do plano do Supabase).</Check>
            <Check ok={false}>Autenticação em dois fatores nas contas Supabase, Vercel e GitHub.</Check>
            <Check ok={false}>Domínio e conta de hospedagem em nome da Vanessa; publicar na Vercel.</Check>
            <Check ok={false}>Monitoramento de erros e limite de gastos.</Check>
            <Check ok={false}>Aviso de privacidade, consentimento de responsáveis e regra de retenção (LGPD).</Check>
            <Check ok={false}>Trocar as senhas provisórias e revogar o token de acesso usado na configuração.</Check>
          </ul>
      </Card>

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
        <CardHeader title="Quem enxerga o quê" icon={UsersRound} description="Princípio de acesso mínimo: a administração mede a plataforma sem ler o conteúdo dos alunos." />
        <Table className="[&_table]:min-w-[680px]">
          <thead>
            <tr>
              <Th>Informação ou ação</Th>
              <Th>Aluno</Th>
              <Th>Professora</Th>
              <Th>Administração</Th>
            </tr>
          </thead>
          <tbody>
            {matrix.map((row) => (
              <tr key={row.what}>
                <Td className="font-medium text-midnight">{row.what}</Td>
                <Td>{cell(row.student)}</Td>
                <Td>{cell(row.teacher)}</Td>
                <Td>{cell(row.admin)}</Td>
              </tr>
            ))}
          </tbody>
        </Table>
        <p className="mt-4 text-[0.76rem] leading-relaxed text-muted">
          Administração é um papel próprio, em conta técnica separada, sem vínculo com aluno nem com a professora. Cada papel entra só na própria área, e o aluno sempre enxerga apenas os próprios dados.
        </p>
      </Card>
    </div>
  );
}
