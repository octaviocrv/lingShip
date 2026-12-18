import "server-only";
import { backendMode } from "@/config/env";
import { tierFor, type PlanTier } from "@/config/plan-tiers";
import { createClient } from "../supabase/server";

/**
 * Categoria (Flow, Momentum...) por aluno, pela frequência semanal. Lê só pela função
 * student_weekly_frequency(): a equipe recebe todos os alunos, o aluno recebe apenas ele mesmo,
 * e nenhum valor em dinheiro passa por aqui. Sem a migração aplicada, devolve vazio (sem selo).
 */
export type StudentTiers = Record<string, PlanTier>;

export async function getStudentTiers(): Promise<StudentTiers> {
  if (backendMode !== "supabase") return {};
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("student_weekly_frequency");
  if (error || !data) return {};
  const tiers: StudentTiers = {};
  for (const row of data as { student_id: string; weekly: number | null }[]) {
    const tier = tierFor(row.weekly);
    if (tier) tiers[row.student_id] = tier;
  }
  return tiers;
}
