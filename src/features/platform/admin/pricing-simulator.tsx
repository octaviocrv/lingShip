"use client";

import { useMemo, useState } from "react";
import { Scale } from "lucide-react";
import { Field } from "@/components/ui/form/text-field";
import { cn } from "@/lib/cn";
import { brl } from "@/lib/format";
import { simulatePricing, type PriceBand } from "@/lib/billing";
import { Card, CardHeader, Table, Td, Th } from "../components/ui";
import { inputClass } from "../courses/new-course-form";

const caps = [
  { value: 0, label: "Sem teto (tudo de uma vez)" },
  { value: 0.15, label: "Até +15% por reajuste" },
  { value: 0.25, label: "Até +25% por reajuste" },
  { value: 0.4, label: "Até +40% por reajuste" },
];
const pctLabel = (v: number) => `${v > 0 ? "+" : ""}${Math.round(v * 100)}%`;
const num = (v: string) => Number(v.replace(",", ".")) || 0;

/**
 * Simulador de padronização: o que acontece com a receita se o valor por aula for unificado
 * (ex.: R$ 100 para 1x/semana e R$ 80 para 2x/semana), com ou sem teto de aumento por etapa.
 * Trabalha sobre faixas agregadas (frequência x valor atual): não identifica nenhum aluno.
 */
export function PricingSimulator({ bands }: { bands: PriceBand[] }) {
  const [t1, setT1] = useState("100");
  const [t2, setT2] = useState("80");
  const [cap, setCap] = useState(0.25);
  const [keepHigher, setKeepHigher] = useState(true);
  const sim = useMemo(() => simulatePricing(bands, { target1x: num(t1), target2x: num(t2), maxIncrease: cap, keepHigher }), [bands, t1, t2, cap, keepHigher]);
  const maxSteps = Math.max(0, ...sim.rows.map((r) => r.stepsToTarget));

  return (
    <Card>
      <CardHeader
        title="Simulador de padronização de preço"
        icon={Scale}
        description="Hoje cada aluno paga um valor por aula diferente (conforme quando entrou). Teste um valor único por frequência e veja o efeito na receita. Nada é alterado: é só conta."
      />
      {bands.length === 0 ? (
        <p className="text-[0.86rem] text-muted">Cadastre os planos dos alunos (na área da professora) para simular.</p>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Field label="Alvo 1x/semana (R$ por aula)" htmlFor="sim-1x">
              <input id="sim-1x" inputMode="decimal" value={t1} onChange={(e) => setT1(e.target.value)} className={inputClass} />
            </Field>
            <Field label="Alvo 2x/semana (R$ por aula)" htmlFor="sim-2x">
              <input id="sim-2x" inputMode="decimal" value={t2} onChange={(e) => setT2(e.target.value)} className={inputClass} />
            </Field>
            <Field label="Transição" htmlFor="sim-cap">
              <select id="sim-cap" value={cap} onChange={(e) => setCap(Number(e.target.value))} className={`${inputClass} cursor-pointer`}>
                {caps.map((c) => (
                  <option key={c.value} value={c.value}>{c.label}</option>
                ))}
              </select>
            </Field>
            <label className="flex items-center gap-2.5 self-end pb-3 text-[0.86rem] text-ink">
              <input type="checkbox" checked={keepHigher} onChange={(e) => setKeepHigher(e.target.checked)} className="size-4 accent-purple" />
              Não baixar quem já paga mais
            </label>
          </div>

          <div className="mt-5 grid gap-3 sm:grid-cols-3">
            <Box label="Receita mensal hoje" value={brl(sim.before)} hint={`média ${brl(sim.avgBefore)} por aula`} />
            <Box label={cap ? "Depois do 1º reajuste" : "Com o valor padronizado"} value={brl(sim.after)} hint={`média ${brl(sim.avgAfter)} por aula`} />
            <Box label="Diferença por mês" value={`${sim.delta >= 0 ? "+" : ""}${brl(sim.delta)}`} hint={`${pctLabel(sim.deltaRate)} · ${sim.delta >= 0 ? "+" : ""}${brl(sim.delta * 12)} em 12 meses`} strong />
          </div>
          {cap > 0 && maxSteps > 1 && (
            <p className="mt-3 text-[0.8rem] text-muted">Com esse teto, a faixa mais distante do alvo chega lá em {maxSteps} reajustes.</p>
          )}

          <Table className="mt-5">
            <thead>
              <tr>
                <Th>Faixa</Th>
                <Th>Alunos</Th>
                <Th>Hoje por aula</Th>
                <Th>Novo por aula</Th>
                <Th>Aumento</Th>
                <Th>Mensalidade nova (por aluno)</Th>
              </tr>
            </thead>
            <tbody>
              {sim.rows.map((r) => (
                <tr key={`${r.weeklyLessons}-${r.lessonPrice}`}>
                  <Td>{r.weeklyLessons}x por semana</Td>
                  <Td className="tabular-nums">{r.students}</Td>
                  <Td className="tabular-nums">{brl(r.lessonPrice)}</Td>
                  <Td className="tabular-nums">
                    {brl(r.newPrice)}
                    {!r.reachesTarget && <span className="ml-1.5 text-[0.72rem] text-muted">(etapa 1 de {r.stepsToTarget})</span>}
                  </Td>
                  <Td className={cn("tabular-nums", r.increase > 0.3 ? "font-semibold text-warning" : "text-ink")}>{pctLabel(r.increase)}</Td>
                  <Td className="tabular-nums">{brl(r.newMonthly)}</Td>
                </tr>
              ))}
            </tbody>
          </Table>
          <p className="mt-4 text-[0.76rem] leading-relaxed text-muted">
            Aumentos acima de 30% aparecem em destaque: são os que mais pedem conversa ou transição em etapas. O reajuste pode coincidir com a renovação de cada contrato.
          </p>
        </>
      )}
    </Card>
  );
}

function Box({ label, value, hint, strong = false }: { label: string; value: string; hint: string; strong?: boolean }) {
  return (
    <div className={cn("rounded-tile p-4", strong ? "bg-surface" : "bg-canvas")}>
      <p className="text-[0.78rem] text-muted">{label}</p>
      <p className="text-[1.3rem] font-semibold tabular-nums text-midnight">{value}</p>
      <p className="mt-1 text-[0.74rem] text-muted">{hint}</p>
    </div>
  );
}
