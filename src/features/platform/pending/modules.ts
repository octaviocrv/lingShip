/**
 * Módulos da plataforma que AINDA não têm dados reais e do que cada um depende.
 * Fonte única do que está pendente: alimenta o aviso mostrado ao usuário (ModulePending) e
 * a tabela de docs/BACKEND.md. Ao conectar um módulo, remova-o daqui e tire o <DemoOnly> da página.
 */
export type Dependency = "database" | "storage" | "meet-drive" | "payments" | "content" | "ai";

export const dependencyLabel: Record<Dependency, string> = {
  database: "Tabelas ainda não modeladas (próxima migração do Supabase)",
  storage: "Supabase Storage (arquivos privados), a configurar com a conta real",
  "meet-drive": "Integração com Google Meet e Drive (permissões da conta da Vanessa)",
  payments: "Pagamentos e checkout (fora do MVP)",
  content: "Conteúdo pedagógico a ser fornecido pela Vanessa",
  ai: "Transcrição e resumo por IA (etapa posterior)",
};

// Já conectados ao banco (fora desta lista): login, alunos, ficha do aluno, início, meu percurso, cursos, conteúdos (materiais e exercícios), configurações do aluno, revisão espaçada (aguarda a migração 20261201000000).
// Painel financeiro da professora (receita, vendas) depende de pagamentos e não existe no modo real.
export const pendingModules = {
  conversations: { title: "Conversas", dependsOn: ["database", "content"] },
  explore: { title: "Explorar", dependsOn: ["content"] },
  purchases: { title: "Compras e assinatura", dependsOn: ["payments"] },
  mentoring: { title: "Mentoria", dependsOn: ["database"] },
  "teacher-mentoring": { title: "Mentoria", dependsOn: ["database"] },
} as const satisfies Record<string, { title: string; dependsOn: readonly Dependency[] }>;

export type PendingModuleId = keyof typeof pendingModules;
