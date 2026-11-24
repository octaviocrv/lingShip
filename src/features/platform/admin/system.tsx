import { Database, ListChecks, ShieldCheck, UsersRound } from "lucide-react";
import { backendMode } from "@/config/env";
import type { AuthPublicSettings, SecurityReport } from "@/server/repositories/admin";
import { Card, CardHeader, PageHeader, Pill, Table, Td, Th } from "../components/ui";
import { Check, StatePill } from "./ui";

type Props = {
  security: SecurityReport;
  auth: AuthPublicSettings | null;
  secretKey: boolean;
  projectHost: string;
  expectedMigrations: number;
};

/** Quem enxerga o quê. Reflete as políticas RLS e as funções do banco (migrações 1 a 4). */
const matrix: { what: string; student: boolean | string; teacher: boolean | string; admin: boolean | string }[] = [
  { what: "Próprio percurso (encontros e produções publicados)", student: true, teacher: true, admin: "Só contagens" },
  { what: "Conteúdo escrito de todos os alunos", student: false, teacher: true, admin: false },
  { what: "Observações privadas da professora", student: false, teacher: true, admin: "Só a quantidade" },
  { what: "Cadastrar alunos, convidar e publicar conteúdo", student: false, teacher: true, admin: false },
  { what: "Métricas, acessos e saúde da plataforma", student: false, teacher: false, admin: true },
  { what: "Auditoria de alterações", student: false, teacher: true, admin: true },
  { what: "Contas e permissões", student: false, teacher: false, admin: "Consulta (alteração só pelo servidor)" },
];

const cell = (v: boolean | string) => (v === true ? <Pill tone="success">Sim</Pill> : v === false ? <Pill>Não</Pill> : <Pill tone="purple">{v}</Pill>);

export function AdminSystemView({ security, auth, secretKey, projectHost, expectedMigrations }: Props) {
  const allRls = security.tables.every((t) => t.rls);
  const noOpen = security.tables.every((t) => t.open_policies === 0);
  const migrationsOk = security.migrations.length >= expectedMigrations;

  return (
    <div className="space-y-6">
      <PageHeader title="Segurança e operação" description="Verificações feitas agora no banco e no servidor, mais o que ainda precisa ser configurado manualmente." />

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="Verificações automáticas" icon={ShieldCheck} />
          <ul className="space-y-3">
            <Check ok={backendMode === "supabase"}>Modo do backend: {backendMode === "supabase" ? "Supabase (dados e login reais)" : backendMode}.</Check>
            <Check ok={allRls}>Row Level Security ligado em {security.tables.filter((t) => t.rls).length} de {security.tables.length} tabelas.</Check>
            <Check ok={noOpen}>Nenhuma política liberada para visitantes sem login.</Check>
            <Check ok={migrationsOk}>{security.migrations.length} migrações aplicadas no banco (esperadas: {expectedMigrations}).</Check>
            {auth ? (
              <>
                <Check ok={auth.signupDisabled}>Cadastro livre {auth.signupDisabled ? "fechado: contas só por convite" : "ABERTO: qualquer pessoa pode criar conta"}.</Check>
                <Check ok={!auth.autoconfirm}>Confirmação de e-mail {auth.autoconfirm ? "desligada" : "exigida"}.</Check>
              </>
            ) : (
              <Check ok={false}>Não foi possível consultar as configurações públicas do Auth agora.</Check>
            )}
            <Check ok={secretKey}>Chave secreta do Supabase presente no servidor (o valor nunca é exibido).</Check>
          </ul>
          <p className="mt-4 text-[0.76rem] text-muted">Projeto: {projectHost}</p>
        </Card>

        <Card>
          <CardHeader title="A configurar (manual)" icon={ListChecks} description="Itens dos documentos do projeto que não dá para verificar daqui." />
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
      </div>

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
