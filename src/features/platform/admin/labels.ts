/** Rótulos em português para o que vem do banco (auditoria e papéis). */
export const actionLabel = { INSERT: "Criou", UPDATE: "Alterou", DELETE: "Removeu" } as const;

export const entityLabel: Record<string, string> = {
  students: "o cadastro",
  sessions: "um encontro",
  teacher_notes: "uma observação privada",
  consents: "um consentimento",
};

export const roleLabel = { student: "Aluno", teacher: "Professora", admin: "Administração" } as const;
