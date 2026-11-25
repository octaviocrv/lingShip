import type { ReactNode } from "react";
import { Hourglass, type LucideIcon } from "lucide-react";
import { EmptyState } from "@/components/feedback";
import { cn } from "@/lib/cn";
import { int, monthLabel } from "@/lib/format";
import type { MonthPoint } from "@/server/repositories/admin";
import { Card, IconTile, Pill } from "../components/ui";

/** Peças da área administrativa. Só apresentação: nenhuma consulta aqui. */

export function StatCard({
  icon,
  label,
  value,
  hint,
  action,
  tone = "purple",
}: {
  icon: LucideIcon;
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  action?: ReactNode;
  tone?: "purple" | "success" | "orange" | "coral";
}) {
  return (
    <Card as="div" className="lg:p-5">
      <div className="flex items-center gap-3.5">
        <IconTile icon={icon} tone={tone} />
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <p className="text-[0.8rem] text-muted">{label}</p>
            {action}
          </div>
          <p className="text-[1.45rem] font-semibold tabular-nums leading-tight text-midnight">{value}</p>
        </div>
      </div>
      {hint && <p className="mt-3 text-[0.76rem] leading-relaxed text-muted">{hint}</p>}
    </Card>
  );
}

/**
 * Métrica prevista, ainda sem fonte de dados: aparece ZERADA e identificada (não é número inventado).
 * `source` diz o que a alimentará; `real` indica que a tabela já existe e o zero é um zero de verdade.
 */
export function PendingMetric({
  icon,
  label,
  source,
  real = false,
  prefix = "",
}: {
  icon: LucideIcon;
  label: string;
  source: string;
  real?: boolean;
  prefix?: string;
}) {
  return (
    <Card as="div" className="lg:p-5">
      <div className="flex items-center gap-3.5">
        <IconTile icon={icon} tone="purple" />
        <div className="min-w-0">
          <p className="text-[0.8rem] text-muted">{label}</p>
          <p className="text-[1.45rem] font-semibold tabular-nums leading-tight text-midnight">{prefix}0</p>
        </div>
      </div>
      <p className="mt-3 flex items-start gap-1.5 text-[0.74rem] leading-relaxed text-muted">
        {!real && <Hourglass aria-hidden className="mt-0.5 size-3 shrink-0" />}
        {real ? `Zero real. ${source}` : `Aguardando: ${source}`}
      </p>
    </Card>
  );
}

/** Barras mensais (encontros e produções). Funciona com tudo zerado. */
export function MonthlyBars({ data }: { data: MonthPoint[] }) {
  const max = Math.max(1, ...data.flatMap((d) => [d.sessions, d.productions]));
  return (
    <figure aria-label="Encontros e produções por mês">
      <div className="flex h-44 items-end gap-1.5 sm:gap-2.5" role="img" aria-label="Gráfico de barras por mês; os valores estão na tabela abaixo">
        {data.map((d) => (
          <div key={d.month} className="flex h-full min-w-0 flex-1 flex-col justify-end">
            <div className="flex h-full items-end justify-center gap-0.5">
              <span
                className="w-full max-w-3 rounded-t bg-purple/80"
                style={{ height: `${(d.sessions / max) * 100}%`, minHeight: d.sessions ? 3 : 0 }}
                title={`${d.sessions} encontros`}
              />
              <span
                className="w-full max-w-3 rounded-t bg-orange/80"
                style={{ height: `${(d.productions / max) * 100}%`, minHeight: d.productions ? 3 : 0 }}
                title={`${d.productions} produções`}
              />
            </div>
            <span className="mt-2 block truncate text-center text-[0.66rem] text-muted">{monthLabel(d.month)}</span>
          </div>
        ))}
      </div>
      <figcaption className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-1 text-[0.76rem] text-muted">
        <span className="flex items-center gap-1.5">
          <span aria-hidden className="size-2.5 rounded-sm bg-purple/80" />
          Encontros
        </span>
        <span className="flex items-center gap-1.5">
          <span aria-hidden className="size-2.5 rounded-sm bg-orange/80" />
          Produções
        </span>
      </figcaption>
      <table className="sr-only">
        <caption>Encontros e produções por mês</caption>
        <thead>
          <tr>
            <th>Mês</th>
            <th>Encontros</th>
            <th>Produções</th>
          </tr>
        </thead>
        <tbody>
          {data.map((d) => (
            <tr key={d.month}>
              <td>{monthLabel(d.month)}</td>
              <td>{d.sessions}</td>
              <td>{d.productions}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}

/** Lista de barras horizontais com o número ao lado. Aceita total zero. */
export function BarList({ items, empty = "Sem dados ainda." }: { items: { label: string; value: number }[]; empty?: string }) {
  const total = items.reduce((sum, i) => sum + i.value, 0);
  const max = Math.max(1, ...items.map((i) => i.value));
  if (items.length === 0) return <EmptyState size="inline" title={empty} />;
  return (
    <ul className="space-y-3.5">
      {items.map((item) => (
        <li key={item.label}>
          <div className="mb-1.5 flex items-baseline justify-between gap-3 text-[0.84rem]">
            <span className="font-medium text-ink">{item.label}</span>
            <span className="tabular-nums text-muted">
              <span className="font-semibold text-midnight">{int(item.value)}</span>
              {total > 0 && <> · {Math.round((item.value / total) * 100)}%</>}
            </span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-chart-soft">
            <div className="h-full rounded-full bg-chart" style={{ width: `${(item.value / max) * 100}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

/** Barra de proporção (ex.: publicado x rascunho). */
export function Split({ label, done, total, doneLabel, restLabel }: { label: string; done: number; total: number; doneLabel: string; restLabel: string }) {
  const pct = total ? Math.round((done / total) * 100) : 0;
  return (
    <div>
      <div className="mb-1.5 flex items-baseline justify-between gap-3 text-[0.84rem]">
        <span className="font-medium text-ink">{label}</span>
        <span className="tabular-nums text-muted">
          <span className="font-semibold text-midnight">{pct}%</span> {doneLabel}
        </span>
      </div>
      <div className="h-2.5 overflow-hidden rounded-full bg-canvas" role="img" aria-label={`${done} de ${total} ${doneLabel}`}>
        <div className="h-full rounded-full bg-success" style={{ width: `${pct}%` }} />
      </div>
      <p className="mt-1.5 text-[0.74rem] text-muted">
        {done} {doneLabel} · {total - done} {restLabel}
      </p>
    </div>
  );
}

export function Check({ ok, children }: { ok: boolean; children: ReactNode }) {
  return (
    <li className="flex items-start gap-2.5 text-[0.86rem]">
      <span
        aria-hidden
        className={cn("mt-0.5 grid size-5 shrink-0 place-items-center rounded-full text-[0.7rem] font-bold", ok ? "bg-success-soft text-success" : "bg-warning-soft text-warning")}
      >
        {ok ? "✓" : "!"}
      </span>
      <span className="text-ink">
        <span className="sr-only">{ok ? "Em ordem: " : "Atenção: "}</span>
        {children}
      </span>
    </li>
  );
}

export const StatePill = ({ ok, yes, no }: { ok: boolean; yes: string; no: string }) => (
  <Pill tone={ok ? "success" : "warning"}>{ok ? yes : no}</Pill>
);
