import Link from "next/link";
import { planTiers, weeklyLabel, type PlanTier } from "@/config/plan-tiers";
import { cn } from "@/lib/cn";

/**
 * Assinatura do aluno no início: nome completo, categoria em serifa e a frequência semanal em cinco
 * traços finos. Sem caixa nem cor chamativa: uma linha fina e muito respiro. Leva a Configurações → Planos.
 */
export function TierBadge({ tier, studentName, href }: { tier: PlanTier; studentName: string; href: string }) {
  return (
    <Link
      href={href}
      aria-label={`${studentName}, plano ${tier.name}, ${weeklyLabel(tier.weekly)}. Ver detalhes do plano`}
      className="group mt-6 block w-fit max-w-full border-l border-orange pl-5 outline-none focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-purple"
    >
      <span className="block truncate text-[0.72rem] font-semibold uppercase tracking-[0.2em] text-muted">{studentName}</span>
      <span className="mt-1.5 block font-serif text-[clamp(1.9rem,1.4rem+1.6vw,2.6rem)] font-medium leading-none tracking-[0.01em] text-midnight">
        {tier.name}
      </span>
      <span className="mt-3 flex items-center gap-3">
        <span aria-hidden className="flex gap-1">
          {planTiers.map((t) => (
            <span key={t.weekly} className={cn("h-px w-5", t.weekly <= tier.weekly ? "bg-midnight" : "bg-midnight/20")} style={{ height: 2 }} />
          ))}
        </span>
        <span className="text-[0.8rem] tracking-wide text-ink">{weeklyLabel(tier.weekly)}</span>
        <span className="text-[0.78rem] font-semibold text-purple opacity-0 transition-opacity duration-200 group-hover:opacity-100 group-focus-visible:opacity-100 max-sm:opacity-100">
          Ver plano →
        </span>
      </span>
    </Link>
  );
}
