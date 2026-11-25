/**
 * Categoria do aluno pela frequência semanal das aulas. Regra provisória definida pela
 * administração em 05/12/2026 ("até então"): ao mudar, altere SÓ aqui e a nota em AGENTS.md.
 *
 * A categoria NÃO guarda valor em dinheiro: é só o nome da faixa de frequência. Preço, desconto
 * e mensalidade continuam exclusivos de Administração → Métricas → Financeiro.
 */
export const planTiers = [
  { weekly: 1, name: "Flow" },
  { weekly: 2, name: "Momentum" },
  { weekly: 3, name: "Expand" },
  { weekly: 4, name: "Accelerate" },
  { weekly: 5, name: "Immerse" },
] as const;

export type PlanTier = (typeof planTiers)[number];

/** Categoria de quem tem `weekly` aulas por semana. Fora de 1 a 5 (ou sem frequência): sem categoria. */
export const tierFor = (weekly: number | null | undefined): PlanTier | null => planTiers.find((t) => t.weekly === weekly) ?? null;

/** "2x por semana" */
export const weeklyLabel = (weekly: number) => `${weekly}x por semana`;
