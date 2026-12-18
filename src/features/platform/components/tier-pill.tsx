import type { PlanTier } from "@/config/plan-tiers";
import { Pill } from "./ui";

/** Selo da categoria do aluno (Flow, Momentum, Expand, Accelerate, Immerse). Sem categoria: nada. */
export function TierPill({ tier, withFrequency = false }: { tier: PlanTier | null | undefined; withFrequency?: boolean }) {
  if (!tier) return null;
  return <Pill tone="purple">{withFrequency ? `${tier.name} · ${tier.weekly}x por semana` : tier.name}</Pill>;
}
