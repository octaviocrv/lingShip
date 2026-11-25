import { Check, Layers } from "lucide-react";
import { planTiers, weeklyLabel, type PlanTier } from "@/config/plan-tiers";
import { cn } from "@/lib/cn";
import { dateBR } from "@/lib/format";
import type { MyBilling } from "@/server/repositories/my-billing";
import { Card, CardHeader } from "../components/ui";

/**
 * Configurações → Planos: em qual categoria o aluno está (pela frequência semanal) e a escada
 * completa das categorias. Mostra frequência e vigência; valores ficam em Pagamentos.
 */
export function MyPlan({ tier, billing }: { tier: PlanTier | null; billing: MyBilling }) {
  const plan = billing.plan;
  return (
    <div id="planos" className="scroll-mt-24 xl:col-span-2">
    <Card>
      <CardHeader title="Planos" icon={Layers} description="Sua categoria vem de quantas vezes por semana você tem aula." />

      {tier ? (
        <div className="rounded-tile bg-midnight p-5 text-snow sm:p-6">
          <p className="text-[0.75rem] font-bold uppercase tracking-[0.12em] text-rose">Você está no plano</p>
          <p className="mt-1.5 font-serif text-[1.75rem] font-semibold leading-tight">{tier.name}</p>
          <dl className="mt-4 grid gap-x-8 gap-y-3 text-[0.86rem] sm:grid-cols-3">
            <Detail label="Frequência" value={weeklyLabel(tier.weekly)} />
            {plan?.period && <Detail label="Modalidade" value={plan.period} />}
            {plan?.contractEnd && <Detail label="Vigência até" value={dateBR(plan.contractEnd)} />}
          </dl>
        </div>
      ) : (
        <p className="rounded-tile bg-surface p-5 text-[0.86rem] text-muted">
          Você ainda não tem uma categoria. Ela aparece aqui assim que a Vanessa combinar sua frequência de aulas.
        </p>
      )}

      <h3 className="mb-3 mt-6 text-[0.95rem] font-semibold text-midnight">Todas as categorias</h3>
      <ul className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
        {planTiers.map((t) => {
          const current = t.weekly === tier?.weekly;
          return (
            <li
              key={t.weekly}
              aria-current={current ? "true" : undefined}
              className={cn("rounded-tile border p-4", current ? "border-purple/40 bg-surface shadow-card" : "border-hairline bg-card")}
            >
              <p className="flex items-center justify-between gap-2 font-serif text-[1.05rem] font-semibold text-midnight">
                {t.name}
                {current && <Check aria-hidden className="size-4 text-purple" />}
              </p>
              <p className="mt-0.5 text-[0.8rem] text-muted">{weeklyLabel(t.weekly)}</p>
              {current && <p className="mt-2 text-[0.72rem] font-semibold text-purple">Seu plano</p>}
            </li>
          );
        })}
      </ul>
      <p className="mt-4 text-[0.78rem] leading-relaxed text-muted">
        Para mudar de categoria, fale com a Vanessa. Valores e faturas ficam na seção Pagamentos, logo abaixo.
      </p>
    </Card>
    </div>
  );
}

function Detail({ label, value }: { label: string; value: string | null }) {
  return (
    <div>
      <dt className="text-[0.75rem] font-semibold text-snow/60">{label}</dt>
      <dd className="mt-0.5 font-semibold">{value}</dd>
    </div>
  );
}
