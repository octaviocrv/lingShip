"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type CSSProperties, type ReactNode } from "react";
import { ResponsiveBar, type BarDatum } from "@nivo/bar";
import { ResponsiveTimeRange } from "@nivo/calendar";
import { ResponsiveLine } from "@nivo/line";
import { ResponsivePie } from "@nivo/pie";
import type { ProductionKind } from "@/domain/types";
import { cn } from "@/lib/cn";

/*
 * Peças visuais do "Meu percurso". Os gráficos usam o Nivo (calendário de frequência, linha,
 * barras); aqui ficam o tema com os tokens da LingShip, as dicas no mesmo estilo e o que não é
 * gráfico (número animado, barra de progresso, entrada ao rolar). Animação só na entrada e na
 * troca de período, nunca em loop, e desligada quando o sistema pede movimento reduzido.
 */

/* Cores com significado ---------------------------------------------------------------------- */

/**
 * Uma cor por forma de produção, sempre a mesma (a cor segue a forma, nunca a posição no ranking).
 * Ordem validada para daltonismo (ΔE adjacente ≥ 9 em deuteranopia). Três tons ficam abaixo de 3:1
 * sobre o branco, então toda marca colorida vem com o nome escrito ao lado ou na dica.
 */
export const kindColor: Record<ProductionKind, string> = {
  speaking: "#6d3fc0",
  writing: "#eb6834",
  retelling: "#1baf7a",
  argument: "#2a78d6",
  storytelling: "#eda100",
  listening: "#e87ba4",
  other: "#9a90a6",
};

/** Intensidade do calendário (um tom só, do claro ao escuro): 1, 2, 3, 4+ registros no dia. */
export const heatRamp = ["#d9c9f1", "#a983e0", "#6d3fc0", "#3f2280"];
export const HEAT_EMPTY = "#efeaf5";

/** Tema do Nivo com a tipografia e as cores da plataforma. */
const theme = {
  text: { fontFamily: "var(--font-montserrat), ui-sans-serif, system-ui, sans-serif", fontSize: 11, fill: "#6f6479" },
  axis: {
    domain: { line: { stroke: "transparent" } },
    ticks: { line: { stroke: "transparent" }, text: { fill: "#6f6479", fontSize: 11 } },
  },
  grid: { line: { stroke: "#eee8f3", strokeWidth: 1 } },
  crosshair: { line: { stroke: "#2b2140", strokeOpacity: 0.3, strokeWidth: 1, strokeDasharray: "0" } },
  tooltip: { container: { background: "transparent", boxShadow: "none", padding: 0 } },
};

/* Movimento ---------------------------------------------------------------------------------------- */

const REDUCED = "(prefers-reduced-motion: reduce)";
const subscribeReduced = (cb: () => void) => {
  const mq = window.matchMedia(REDUCED);
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
};

export function useReducedMotion() {
  return useSyncExternalStore(subscribeReduced, () => window.matchMedia(REDUCED).matches, () => false);
}

/** true quando o elemento entrou na tela (uma vez só). */
export function useInView<T extends Element>(margin = "0px 0px -8% 0px") {
  const ref = useRef<T>(null);
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || inView) return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          setInView(true);
          io.disconnect();
        }
      },
      { rootMargin: margin },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [inView, margin]);
  return [ref, inView] as const;
}

/** Bloco que sobe suavemente ao entrar na tela. */
export function Reveal({ children, className, delay = 0 }: { children: ReactNode; className?: string; delay?: number }) {
  const [ref, inView] = useInView<HTMLDivElement>();
  return (
    <div ref={ref} data-in={inView ? "" : undefined} className={cn("jx-reveal", className)} style={{ "--d": `${delay}ms` } as CSSProperties}>
      {children}
    </div>
  );
}

const easeOut = (t: number) => 1 - Math.pow(1 - t, 4);

/** Número que conta até o valor quando aparece e quando muda (troca de período). */
export function AnimatedNumber({ value, format = (v) => Math.round(v).toLocaleString("pt-BR"), className }: { value: number; format?: (v: number) => string; className?: string }) {
  const [ref, inView] = useInView<HTMLSpanElement>();
  const reduced = useReducedMotion();
  const [shown, setShown] = useState(0);
  const from = useRef(0);
  useEffect(() => {
    if (!inView || reduced) {
      from.current = value;
      return;
    }
    const start = performance.now();
    const a = from.current;
    const dur = a === 0 ? 900 : 550;
    let raf = 0;
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / dur);
      setShown(a + (value - a) * easeOut(t));
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      from.current = value;
    };
  }, [value, inView, reduced]);
  return (
    <span ref={ref} className={className}>
      <span aria-hidden>{format(reduced ? value : inView ? shown : 0)}</span>
      <span className="sr-only">{format(value)}</span>
    </span>
  );
}

/** Barra de progresso que se preenche ao entrar na tela e desliza quando o valor muda. */
export function Meter({ value, max, color = "var(--color-chart)", className, label }: { value: number; max: number; color?: string; className?: string; label?: string }) {
  const [ref, inView] = useInView<HTMLDivElement>();
  const pct = max > 0 ? Math.max(value > 0 ? 2 : 0, (value / max) * 100) : 0;
  return (
    <div ref={ref} className={cn("h-2 overflow-hidden rounded-full bg-chart-soft", className)} role={label ? "img" : undefined} aria-label={label}>
      <div className="jx-meter h-full rounded-full" style={{ width: inView ? `${pct}%` : 0, background: color }} />
    </div>
  );
}

/* Dica (mesmo visual em todos os gráficos) ----------------------------------------------------- */

export function TipBox({ title, children }: { title: ReactNode; children?: ReactNode }) {
  return (
    <div className="jx-tip max-w-72 rounded-xl bg-midnight px-3 py-2 text-snow shadow-card">
      <p className="text-[0.84rem] font-semibold leading-snug">{title}</p>
      {children && <div className="mt-1 text-[0.72rem] leading-snug text-snow/75">{children}</div>}
    </div>
  );
}

/** Só monta o gráfico quando ele entra na tela (assim a animação de entrada é vista). */
function Mount({ height, children, className }: { height: number; children: (visible: boolean) => ReactNode; className?: string }) {
  const [ref, inView] = useInView<HTMLDivElement>("0px 0px -4% 0px");
  return (
    <div ref={ref} className={cn("relative w-full", className)} style={{ height }}>
      {inView && children(true)}
    </div>
  );
}

/* Calendário de frequência ------------------------------------------------------------------------ */

export type HeatDay = { date: string; count: number; title: string; lines: string[] };

/**
 * Semanas em colunas e dias em linhas, como o histórico de contribuições do GitHub. O dia escolhido
 * abre, logo abaixo, a lista dos registros que o pintaram.
 */
export function FrequencyCalendar({
  days,
  from,
  to,
  selected,
  onSelect,
  label,
}: {
  days: Map<string, HeatDay>;
  from: string;
  to: string;
  selected: string | null;
  onSelect: (date: string | null) => void;
  label: string;
}) {
  const scroller = useRef<HTMLDivElement>(null);
  const weeks = Math.ceil((Date.parse(to) - Date.parse(from)) / (7 * 86_400_000)) + 1;
  const data = [...days.values()].map((d) => ({ day: d.date, value: d.count }));

  useEffect(() => {
    const el = scroller.current;
    if (el) el.scrollLeft = el.scrollWidth; // no celular, a semana mais recente fica à vista
  }, [weeks]);

  return (
    <div ref={scroller} className="-mx-1 overflow-x-auto px-1 no-scrollbar" role="group" aria-label={label}>
      <div style={{ minWidth: Math.max(300, weeks * 16 + 40) }}>
        <Mount height={150}>
          {() => (
            <ResponsiveTimeRange
              data={data}
              // o Nivo lê aaaa-mm-dd como UTC; meia-noite local evita deslocar um dia no fuso de Brasília
              from={new Date(`${from}T00:00:00`)}
              to={new Date(`${to}T00:00:00`)}
              firstWeekday="monday"
              weekdays={["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"]}
              weekdayTicks={[0, 2, 4]}
              weekdayLegendOffset={30}
              monthLegend={(_y, m) => ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"][m]}
              emptyColor={HEAT_EMPTY}
              colors={heatRamp}
              minValue={1}
              maxValue={4}
              margin={{ top: 22, right: 2, bottom: 2, left: 0 }}
              dayRadius={3}
              daySpacing={3}
              square
              dayBorderWidth={0}
              theme={theme}
              role="img"
              onClick={(d) => {
                const v = days.get(isoOf(d.date));
                if (v) onSelect(selected === v.date ? null : v.date);
              }}
              tooltip={(d) => {
                const v = days.get(d.day);
                return <TipBox title={v?.title ?? d.day}>{v?.lines.slice(0, 4).map((l, i) => <p key={i} className="truncate">{l}</p>)}</TipBox>;
              }}
            />
          )}
        </Mount>
      </div>
    </div>
  );
}

const isoOf = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

export function HeatLegend() {
  return (
    <div className="flex items-center gap-1.5 text-[0.7rem] text-muted" aria-hidden>
      menos
      {[HEAT_EMPTY, ...heatRamp].map((c) => (
        <span key={c} className="size-[11px] rounded-[3px]" style={{ background: c }} />
      ))}
      mais
    </div>
  );
}

/* Linha de evolução ------------------------------------------------------------------------------- */

export type LinePoint = { key: string; label: string; value: number | null; note?: string };

/**
 * Uma medida ao longo dos meses (um gráfico por medida: nunca dois eixos no mesmo gráfico).
 * Mês sem produção fica sem ponto, em vez de virar zero.
 */
export function TrendLine({
  points,
  format,
  label,
  color = "#6d3fc0",
  height = 170,
  area = false,
}: {
  points: LinePoint[];
  format: (v: number) => string;
  label: string;
  color?: string;
  height?: number;
  area?: boolean;
}) {
  const reduced = useReducedMotion();
  const values = points.map((p) => p.value).filter((v): v is number => v !== null);
  if (!values.length) return <p className="grid place-items-center text-[0.82rem] text-muted" style={{ height }}>Sem produções neste período.</p>;
  const every = Math.max(1, Math.ceil(points.length / 6));
  const byKey = new Map(points.map((p) => [p.key, p]));
  const max = Math.max(...values);

  return (
    <figure aria-label={label}>
      <Mount height={height}>
        {() => (
          <ResponsiveLine
            data={[{ id: label, data: points.map((p) => ({ x: p.key, y: p.value })) }]}
            margin={{ top: 12, right: 14, bottom: 26, left: 40 }}
            xScale={{ type: "point" }}
            yScale={{ type: "linear", min: 0, max: max * 1.15 || 1 }}
            curve="monotoneX"
            colors={[color]}
            lineWidth={2}
            enableArea={area}
            areaOpacity={0.1}
            pointSize={8}
            pointColor={color}
            pointBorderWidth={2}
            pointBorderColor="#ffffff"
            enableGridX={false}
            gridYValues={3}
            axisLeft={{ tickValues: 3, tickSize: 0, tickPadding: 8, format: (v) => format(Number(v)) }}
            axisBottom={{ tickSize: 0, tickPadding: 8, format: (v) => (points.findIndex((p) => p.key === v) % every === 0 ? (byKey.get(String(v))?.label ?? "") : "") }}
            enableSlices="x"
            enableCrosshair
            crosshairType="x"
            sliceTooltip={({ slice }) => {
              const pt = byKey.get(String(slice.points[0]?.data.x));
              return pt ? <TipBox title={pt.value !== null ? format(pt.value) : "Sem registro"}>{pt.label}{pt.note ? ` · ${pt.note}` : ""}</TipBox> : null;
            }}
            theme={theme}
            animate={!reduced}
            motionConfig="gentle"
            role="img"
            ariaLabel={label}
          />
        )}
      </Mount>
      <table className="sr-only">
        <caption>{label}</caption>
        <tbody>
          {points.map((p) => (
            <tr key={p.key}>
              <th scope="row">{p.label}</th>
              <td>{p.value !== null ? format(p.value) : "sem registro"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}

/* Várias linhas (mesma unidade, mesmo eixo) ---------------------------------------------------------- */

export type LineSeries = { id: string; label: string; color: string; values: number[] };

/**
 * Várias medidas da MESMA unidade ao longo dos meses (ex.: produções por forma). Cada série
 * mantém a própria cor; a legenda fica fora do gráfico, com os nomes escritos.
 */
export function MultiLine({
  months,
  series,
  label,
  height = 260,
  empty = "Sem registros neste período.",
}: {
  months: { key: string; label: string }[];
  series: LineSeries[];
  label: string;
  height?: number;
  empty?: string;
}) {
  const reduced = useReducedMotion();
  const max = Math.max(0, ...series.flatMap((s) => s.values));
  if (!series.length || max === 0) return <p className="grid place-items-center text-[0.84rem] text-muted" style={{ height }}>{empty}</p>;
  const monthOf = new Map(months.map((m) => [m.key, m.label]));

  return (
    <figure aria-label={label} className="space-y-3">
      <Mount height={height}>
        {() => (
          <ResponsiveLine
            data={series.map((s) => ({ id: s.label, data: months.map((m, i) => ({ x: m.key, y: s.values[i] ?? 0 })) }))}
            margin={{ top: 12, right: 16, bottom: 28, left: 36 }}
            xScale={{ type: "point" }}
            yScale={{ type: "linear", min: 0, max: Math.ceil(max * 1.15) || 1 }}
            curve="monotoneX"
            colors={series.map((s) => s.color)}
            lineWidth={2}
            pointSize={7}
            pointColor={{ from: "serieColor" }}
            pointBorderWidth={2}
            pointBorderColor="#ffffff"
            enableGridX={false}
            gridYValues={4}
            axisLeft={{ tickValues: 4, tickSize: 0, tickPadding: 8, format: (v) => (Number.isInteger(Number(v)) ? String(v) : "") }}
            axisBottom={{ tickSize: 0, tickPadding: 8, format: (v) => monthOf.get(String(v)) ?? "" }}
            enableSlices="x"
            enableCrosshair
            crosshairType="x"
            sliceTooltip={({ slice }) => (
              <TipBox title={monthOf.get(String(slice.points[0]?.data.x)) ?? ""}>
                {slice.points
                  .filter((p) => Number(p.data.y) > 0)
                  .map((p) => `${p.seriesId}: ${p.data.y}`)
                  .join(" · ") || "Sem registros"}
              </TipBox>
            )}
            theme={theme}
            animate={!reduced}
            motionConfig="gentle"
            role="img"
            ariaLabel={label}
          />
        )}
      </Mount>
      <Legend items={series.map((s) => ({ label: s.label, color: s.color }))} />
      <table className="sr-only">
        <caption>{label}</caption>
        <thead>
          <tr>
            <th scope="col">Mês</th>
            {series.map((s) => <th key={s.id} scope="col">{s.label}</th>)}
          </tr>
        </thead>
        <tbody>
          {months.map((m, i) => (
            <tr key={m.key}>
              <th scope="row">{m.label}</th>
              {series.map((s) => <td key={s.id}>{s.values[i] ?? 0}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}

/* Barras -------------------------------------------------------------------------------------------- */

/**
 * Colunas por mês, empilhadas por categoria (ex.: formas de produção). Cada categoria mantém
 * a própria cor; a legenda fica fora do gráfico, com os nomes escritos.
 */
export function MonthlyBars({
  rows,
  keys,
  colors,
  label,
  height = 200,
  unit,
}: {
  rows: (BarDatum & { month: string; label: string })[];
  keys: string[];
  colors: Record<string, string>;
  label: string;
  height?: number;
  unit: [string, string];
}) {
  const reduced = useReducedMotion();
  const every = Math.max(1, Math.ceil(rows.length / 7));
  const max = Math.max(1, ...rows.map((r) => keys.reduce((a, k) => a + Number(r[k] ?? 0), 0)));
  return (
    <figure aria-label={label}>
      <Mount height={height}>
        {() => (
          <ResponsiveBar
            data={rows}
            keys={keys}
            indexBy="month"
            margin={{ top: 8, right: 4, bottom: 26, left: 30 }}
            padding={0.35}
            innerPadding={2}
            borderRadius={3}
            colors={({ id }) => colors[String(id)] ?? "#9a90a6"}
            valueScale={{ type: "linear", max: Math.max(max, 3) }}
            enableLabel={false}
            enableGridY
            gridYValues={Math.min(3, max)}
            axisLeft={{ tickValues: Math.min(3, max), tickSize: 0, tickPadding: 8, format: (v) => (Number.isInteger(v) ? String(v) : "") }}
            axisBottom={{ tickSize: 0, tickPadding: 8, format: (v) => (rows.findIndex((r) => r.month === v) % every === 0 ? (rows.find((r) => r.month === v)?.label ?? "") : "") }}
            tooltip={({ id, value, data }) => (
              <TipBox title={`${value} ${value === 1 ? unit[0] : unit[1]}`}>
                {String(id)} · {String((data as { label?: string }).label ?? "")}
              </TipBox>
            )}
            theme={theme}
            animate={!reduced}
            motionConfig="gentle"
            role="img"
            ariaLabel={label}
            barAriaLabel={(d) => `${d.id}, ${d.data.label}: ${d.value}`}
          />
        )}
      </Mount>
      <table className="sr-only">
        <caption>{label}</caption>
        <thead>
          <tr>
            <th>Mês</th>
            {keys.map((k) => (
              <th key={k}>{k}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.month}>
              <th scope="row">{r.label}</th>
              {keys.map((k) => (
                <td key={k}>{Number(r[k] ?? 0)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}

/** Legenda com os nomes escritos (a cor nunca é a única pista). */
export function Legend({ items }: { items: { label: string; color: string }[] }) {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1.5 text-[0.74rem] text-ink">
      {items.map((i) => (
        <li key={i.label} className="inline-flex items-center gap-1.5">
          <span aria-hidden className="size-2.5 rounded-[3px]" style={{ background: i.color }} />
          {i.label}
        </li>
      ))}
    </ul>
  );
}

/* Linha por encontro (valor + média móvel, mesma unidade e mesmo eixo) ------------------------------ */

export type SeriesPoint = { key: string; label: string; value: number | null; avg: number | null; detail?: string };

export function SessionLine({ points, format, label, height = 260 }: { points: SeriesPoint[]; format: (v: number) => string; label: string; height?: number }) {
  const reduced = useReducedMotion();
  const vals = points.flatMap((p) => [p.value, p.avg]).filter((v): v is number => v !== null);
  if (!vals.length) return <p className="grid place-items-center text-[0.82rem] text-muted" style={{ height }}>Nenhum encontro com produção neste período.</p>;
  const byKey = new Map(points.map((p) => [p.key, p]));
  const every = Math.max(1, Math.ceil(points.length / 8));
  const max = Math.max(...vals);
  return (
    <figure aria-label={label}>
      <Mount height={height}>
        {() => (
          <ResponsiveLine
            data={[
              { id: "Média dos últimos 3", data: points.map((p) => ({ x: p.key, y: p.avg })) },
              { id: "Encontro", data: points.map((p) => ({ x: p.key, y: p.value })) },
            ]}
            margin={{ top: 14, right: 16, bottom: 30, left: 44 }}
            xScale={{ type: "point" }}
            yScale={{ type: "linear", min: 0, max: max * 1.12 || 1 }}
            curve="monotoneX"
            colors={["#f97316", "#6d3fc0"]}
            lineWidth={2}
            enablePoints
            pointSize={7}
            pointColor={{ from: "serieColor" }}
            pointBorderWidth={2}
            pointBorderColor="#ffffff"
            enableArea
            areaOpacity={0.06}
            enableGridX={false}
            gridYValues={4}
            axisLeft={{ tickValues: 4, tickSize: 0, tickPadding: 8, format: (v) => format(Number(v)) }}
            axisBottom={{ tickSize: 0, tickPadding: 10, format: (v) => (points.findIndex((p) => p.key === v) % every === 0 ? (byKey.get(String(v))?.label ?? "") : "") }}
            enableSlices="x"
            enableCrosshair
            crosshairType="x"
            sliceTooltip={({ slice }) => {
              const p = byKey.get(String(slice.points[0]?.data.x));
              if (!p) return null;
              return (
                <TipBox title={p.value !== null ? format(p.value) : "—"}>
                  <p>{p.label}</p>
                  {p.avg !== null && <p>Média dos últimos 3: {format(p.avg)}</p>}
                  {p.detail && <p>{p.detail}</p>}
                </TipBox>
              );
            }}
            theme={theme}
            animate={!reduced}
            motionConfig="gentle"
            role="img"
            ariaLabel={label}
          />
        )}
      </Mount>
      <table className="sr-only">
        <caption>{label}</caption>
        <tbody>
          {points.map((p) => (
            <tr key={p.key}>
              <th scope="row">{p.label}</th>
              <td>{p.value !== null ? format(p.value) : "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}

/* Barras horizontais (uma categoria por linha, nome e valor escritos) ------------------------------ */

export function HBars({ items, label, unit }: { items: { label: string; value: number; color: string }[]; label: string; unit: [string, string] }) {
  const reduced = useReducedMotion();
  const total = items.reduce((a, i) => a + i.value, 0) || 1;
  const data = [...items].reverse().map((i) => ({ label: i.label, value: i.value }));
  const color = new Map(items.map((i) => [i.label, i.color]));
  return (
    <figure aria-label={label}>
      <Mount height={Math.max(120, items.length * 38 + 16)}>
        {() => (
          <ResponsiveBar
            data={data}
            keys={["value"]}
            indexBy="label"
            layout="horizontal"
            margin={{ top: 4, right: 92, bottom: 4, left: 112 }}
            padding={0.38}
            borderRadius={4}
            colors={({ indexValue }) => color.get(String(indexValue)) ?? "#9a90a6"}
            enableGridX={false}
            enableGridY={false}
            axisLeft={{ tickSize: 0, tickPadding: 10 }}
            axisBottom={null}
            enableLabel={false}
            enableTotals={false}
            layers={[
              "bars",
              "axes",
              ({ bars }) => (
                <g>
                  {bars.map((b) => (
                    <text key={b.key} x={b.x + b.width + 8} y={b.y + b.height / 2} dominantBaseline="central" style={{ fontSize: 12, fill: "#2b2140", fontWeight: 600 }}>
                      {b.data.value}
                      <tspan style={{ fill: "#6f6479", fontWeight: 400 }}> · {Math.round(((b.data.value ?? 0) / total) * 100)}%</tspan>
                    </text>
                  ))}
                </g>
              ),
            ]}
            tooltip={({ indexValue, value }) => <TipBox title={`${value} ${value === 1 ? unit[0] : unit[1]}`}>{String(indexValue)} · {Math.round((value / total) * 100)}% do total</TipBox>}
            theme={theme}
            animate={!reduced}
            motionConfig="gentle"
            role="img"
            ariaLabel={label}
          />
        )}
      </Mount>
      <table className="sr-only">
        <caption>{label}</caption>
        <tbody>
          {items.map((i) => (
            <tr key={i.label}>
              <th scope="row">{i.label}</th>
              <td>{i.value}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}

/* Rosca (parte do todo, poucas fatias, nomes e números na legenda) --------------------------------- */

export function Donut({ items, center, centerLabel, label }: { items: { id: string; value: number; color: string }[]; center: string; centerLabel: string; label: string }) {
  const reduced = useReducedMotion();
  const total = items.reduce((a, i) => a + i.value, 0) || 1;
  return (
    <figure aria-label={label}>
      <div className="relative">
        <Mount height={200}>
          {() => (
            <ResponsivePie
              data={items}
              colors={items.map((i) => i.color)}
              margin={{ top: 6, right: 6, bottom: 6, left: 6 }}
              innerRadius={0.62}
              padAngle={1.2}
              cornerRadius={3}
              activeOuterRadiusOffset={6}
              enableArcLabels={false}
              enableArcLinkLabels={false}
              borderWidth={0}
              tooltip={({ datum }) => (
                <TipBox title={`${datum.value} ${datum.value === 1 ? "produção" : "produções"}`}>
                  {String(datum.id)} · {Math.round((datum.value / total) * 100)}%
                </TipBox>
              )}
              theme={theme}
              animate={!reduced}
              motionConfig="gentle"
              role="img"
            />
          )}
        </Mount>
        <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">
          <div>
            <p className="text-[1.6rem] font-bold leading-none text-midnight">{center}</p>
            <p className="mt-1 text-[0.68rem] font-semibold text-muted">{centerLabel}</p>
          </div>
        </div>
      </div>
      <ul className="mt-4 grid grid-cols-2 gap-x-4 gap-y-1.5 text-[0.76rem]">
        {items.map((i) => (
          <li key={i.id} className="flex items-center justify-between gap-2">
            <span className="flex min-w-0 items-center gap-1.5 text-ink">
              <span aria-hidden className="size-2.5 shrink-0 rounded-full" style={{ background: i.color }} />
              <span className="truncate">{i.id}</span>
            </span>
            <span className="shrink-0 tabular-nums text-muted">
              {i.value} · {Math.round((i.value / total) * 100)}%
            </span>
          </li>
        ))}
      </ul>
    </figure>
  );
}

/* Barras finas por encontro (uma série, a última em destaque) --------------------------------------- */

export function ThinBars({ items, format, label, height = 190 }: { items: { key: string; label: string; value: number; detail?: string }[]; format: (v: number) => string; label: string; height?: number }) {
  const reduced = useReducedMotion();
  if (!items.length) return <p className="grid place-items-center text-[0.82rem] text-muted" style={{ height }}>Nenhum encontro com produção neste período.</p>;
  const byKey = new Map(items.map((i) => [i.key, i]));
  const last = items.at(-1)!.key;
  return (
    <figure aria-label={label}>
      <Mount height={height}>
        {() => (
          <ResponsiveBar
            data={items.map((i) => ({ key: i.key, value: i.value }))}
            keys={["value"]}
            indexBy="key"
            margin={{ top: 6, right: 0, bottom: 6, left: 0 }}
            padding={items.length > 24 ? 0.35 : 0.55}
            borderRadius={3}
            colors={({ indexValue }) => (indexValue === last ? "#f97316" : "#6d3fc0")}
            enableGridY={false}
            axisLeft={null}
            axisBottom={null}
            enableLabel={false}
            tooltip={({ indexValue, value }) => {
              const i = byKey.get(String(indexValue));
              return (
                <TipBox title={format(value)}>
                  <p>{i?.label}</p>
                  {i?.detail && <p>{i.detail}</p>}
                </TipBox>
              );
            }}
            theme={theme}
            animate={!reduced}
            motionConfig="gentle"
            role="img"
            ariaLabel={label}
          />
        )}
      </Mount>
      <table className="sr-only">
        <caption>{label}</caption>
        <tbody>
          {items.map((i) => (
            <tr key={i.key}>
              <th scope="row">{i.label}</th>
              <td>{format(i.value)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}

/** Anel de porcentagem para tabelas (o número vem escrito ao lado). */
export function Ring({ value, label }: { value: number; label: string }) {
  const r = 9;
  const c = 2 * Math.PI * r;
  const v = Math.max(0, Math.min(1, value));
  return (
    <span className="inline-flex items-center gap-2" title={label}>
      <svg viewBox="0 0 24 24" className="size-6 -rotate-90" aria-hidden>
        <circle cx="12" cy="12" r={r} fill="none" stroke="var(--color-chart-soft)" strokeWidth="3.5" />
        <circle cx="12" cy="12" r={r} fill="none" stroke="var(--color-purple)" strokeWidth="3.5" strokeLinecap="round" strokeDasharray={`${v * c} ${c}`} className="jx-meter" />
      </svg>
      <span className="w-9 text-right tabular-nums">{Math.round(v * 100)}%</span>
      <span className="sr-only">{label}</span>
    </span>
  );
}
