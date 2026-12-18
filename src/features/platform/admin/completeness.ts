import type { AdminStudent } from "@/server/repositories/admin";

/**
 * Quão completo está o cadastro de um aluno para ele poder usar a plataforma. Não inventa nada:
 * só confere o que existe. O consentimento só conta para menor de idade.
 */
export function completeness(s: AdminStudent) {
  const checks: { label: string; ok: boolean }[] = [
    { label: "Sobrenome", ok: s.has_surname },
    { label: "E-mail", ok: Boolean(s.email) },
    { label: "Objetivo com o inglês", ok: s.has_goal },
    { label: "Área de atuação", ok: s.has_occupation },
  ];
  if (s.is_minor) checks.push({ label: "Consentimento do responsável", ok: s.has_consent });
  return {
    checks,
    total: checks.length,
    done: checks.filter((c) => c.ok).length,
    missing: checks.filter((c) => !c.ok).map((c) => c.label),
  };
}
