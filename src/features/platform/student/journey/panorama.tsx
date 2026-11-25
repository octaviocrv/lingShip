"use client";

import Link from "next/link";
import { Fragment, useMemo, useState, type ReactNode } from "react";
import {
  AlertCircle,
  ArrowDown,
  ArrowRight,
  ArrowUp,
  ArrowUpRight,
  BookA,
  CalendarCheck2,
  CheckCircle2,
  ChevronDown,
  Circle,
  ClipboardCheck,
  Compass,
  GraduationCap,
  Languages,
  type LucideIcon,
} from "lucide-react";
import { routes } from "@/config/routes";
import { dateBR, monthLabel } from "@/lib/format";
import { cn } from "@/lib/cn";
import { OpenCue } from "../../components/ui";
import {
  activitySummary,
  cumulativeVocabulary,
  dayEventLabel,
  dayEvents,
  formShares,
  inRange,
  keptWords,
  markStats,
  moments as momentsOf,
  monthOf,
  monthsIn,
  notBack,
  NOT_BACK_DAYS,
  regularity,
  sessionRows,
  type DayEventKind,
  type MarkStat,
  type MarkUse,
  type PathData,
  type Period,
  type SessionRow,
} from "./analytics";
import { MARKS, type MarkGroup } from "./language";
import { journeyHref } from "./period";
import { Highlight, HowCounted, Segmented, plural } from "./shared";
import { AnimatedNumber, Donut, FrequencyCalendar, HeatLegend, kindColor, Meter, MonthlyBars, Reveal, Ring, ThinBars, TrendLine, type HeatDay } from "./viz";

/*
 * Panorama do percurso, no formato de painel: quatro indicadores no topo, três gráficos no meio
 * (formas, encontro a encontro, vocabulário), a tabela dos encontros com as atividades ao lado e,
 * abaixo, frequência, recursos da língua, pontos para retomar e marcos. Só dados do próprio aluno.
 */

const n1 = (v: number) => v.toLocaleString("pt-BR", { maximumFractionDigits: 1 });
const int = (v: number) => Math.round(v).toLocaleString("pt-BR");
const pct = (v: number) => `${Math.round(v * 100)}%`;
const TOTAL_MARKS = MARKS.length;

/* Moldura dos cartões (título em sans, como um painel) ------------------------------------------- */

function Box({ id, className, children }: { id?: string; className?: string; children: ReactNode }) {
  return <section id={id} className={cn("min-w-0 scroll-mt-24 rounded-box bg-card p-5 shadow-card lg:p-6", className)}>{children}</section>;
}

function BoxHead({ title, sub, action }: { title: ReactNode; sub?: ReactNode; action?: ReactNode }) {
  return (
    <header className="mb-4 flex items-start justify-between gap-3">
      <div className="min-w-0">
        <h2 className="text-[1rem] font-semibold leading-snug text-midnight">{title}</h2>
        {sub && <p className="mt-0.5 text-[0.76rem] text-muted">{sub}</p>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </header>
  );
}

export function Panorama({ data, period }: { data: PathData; period: Period }) {
  const r = period.range;
  const calc = useMemo(() => {
    const scoped = data.productions.filter((p) => inRange(p.date, r));
    return {
      scoped,
      rows: sessionRows(data, r),
      marks: markStats(scoped, data.productions, r),
      forms: formShares(scoped, data.productions, r, !period.previous),
      vocab: cumulativeVocabulary(data.productions, r),
      reg: regularity(data.sessions.map((s) => s.date), r),
      act: activitySummary(data, r),
      sessions: data.sessions.filter((s) => inRange(s.date, r)).length,
    };
  }, [data, period, r]);

  const vocabEnd = calc.vocab.at(-1)?.total ?? 0;
  const vocabNew = calc.vocab.reduce((a, v) => a + v.added, 0);

  return (
    <div className="space-y-5">
      {/* 1. Indicadores */}
      <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi
          icon={CalendarCheck2}
          tone="purple"
          value={calc.sessions}
          label={`encontros em ${plural(calc.reg.weeks, "semana", "semanas")}`}
          bar={calc.reg.weeks ? calc.reg.weeksWithSession / calc.reg.weeks : 0}
          barLabel="das semanas tiveram encontro"
        />
        <Kpi
          icon={BookA}
          tone="orange"
          value={vocabEnd}
          label={`palavras diferentes · +${int(vocabNew)} no período`}
          bar={vocabEnd ? vocabNew / vocabEnd : 0}
          barLabel="das suas palavras são novas neste período"
        />
        <Kpi
          icon={Languages}
          tone="green"
          value={calc.marks.length}
          suffix={` de ${TOTAL_MARKS}`}
          label="jeitos de dizer que você usa"
          bar={calc.marks.length / TOTAL_MARKS}
          barLabel="dos jeitos que acompanhamos"
        />
        <Kpi
          icon={ClipboardCheck}
          tone="blue"
          value={calc.act.delivered}
          suffix={calc.act.total ? ` de ${calc.act.total}` : ""}
          label="atividades entregues"
          bar={calc.act.total ? calc.act.delivered / calc.act.total : 0}
          barLabel={calc.act.withDue ? `${calc.act.onTime} de ${calc.act.withDue} no prazo` : "das atividades deste período"}
        />
      </div>

      {/* 2. Gráficos */}
      <div className="grid gap-5 lg:grid-cols-2 xl:grid-cols-3">
        <Reveal>
          <Box className="h-full">
            <BoxHead title="Como você se comunica" sub={`${plural(calc.forms.length, "tipo", "tipos")} de prática neste período`} />
            {calc.forms.length ? (
              <Donut items={calc.forms.map((f) => ({ id: f.form, value: f.count, color: kindColor[f.kind] }))} center={int(calc.scoped.length)} centerLabel="práticas" label="Práticas por tipo" />
            ) : (
              <Empty>Nenhuma prática neste período.</Empty>
            )}
          </Box>
        </Reveal>
        <Reveal delay={60}>
          <PerSession rows={calc.rows} />
        </Reveal>
        <Reveal delay={120} className="lg:col-span-2 xl:col-span-1">
          <Box className="h-full">
            <BoxHead title="Vocabulário" sub="palavras diferentes que você já usou" />
            <p className="text-[1.9rem] font-bold leading-none text-midnight">
              <AnimatedNumber value={vocabEnd} />
            </p>
            <p className="mt-1 text-[0.76rem] text-muted">
              +{int(vocabNew)} palavras novas em {plural(calc.rows.length, "encontro", "encontros")}
            </p>
            <div className="mt-3">
              <TrendLine
                points={calc.vocab.map((v) => ({ key: v.month, label: monthLabel(v.month), value: v.total, note: v.added ? `+${v.added} novas` : "nenhuma nova" }))}
                format={int}
                label="Palavras diferentes que você já usou, mês a mês"
                area
                height={170}
              />
            </div>
          </Box>
        </Reveal>
      </div>

      {/* 3. Encontros + atividades */}
      <div className="grid gap-5 xl:grid-cols-[1.75fr_1fr]">
        <Reveal>
          <SessionsTable rows={calc.rows} />
        </Reveal>
        <Reveal delay={80}>
          <Tasks data={data} period={period} />
        </Reveal>
      </div>

      {/* 4. Frequência */}
      <Frequency data={data} period={period} />

      {/* 5. Recursos da língua */}
      <MarksTable marks={calc.marks} today={data.today} period={period} />

      {/* 6. Retomar + marcos */}
      <div className="grid gap-5 xl:grid-cols-2">
        <Reinforce data={data} period={period} marks={calc.marks} />
        <Moments data={data} period={period} />
      </div>
    </div>
  );
}

function Empty({ children }: { children: ReactNode }) {
  return <p className="grid min-h-40 place-items-center text-center text-[0.82rem] text-muted">{children}</p>;
}

/* Indicador -------------------------------------------------------------------------------------------- */

const toneClass = {
  purple: { tile: "bg-surface text-purple", bar: "#6d3fc0" },
  orange: { tile: "bg-orange/12 text-orange-deep", bar: "#f97316" },
  green: { tile: "bg-[#1baf7a]/12 text-[#0f7a54]", bar: "#1baf7a" },
  blue: { tile: "bg-[#2a78d6]/12 text-[#1c5cab]", bar: "#2a78d6" },
};

function Kpi({ icon: Icon, tone, value, suffix, label, bar, barLabel }: { icon: LucideIcon; tone: keyof typeof toneClass; value: number; suffix?: string; label: string; bar: number; barLabel: string }) {
  const t = toneClass[tone];
  return (
    <Reveal>
      <Box className="h-full">
        <div className="flex items-start justify-between gap-3">
          <p className="text-[1.65rem] font-bold leading-none text-midnight">
            <AnimatedNumber value={value} />
            {suffix && <span className="text-[1rem] font-semibold text-muted">{suffix}</span>}
          </p>
          <span className={cn("grid size-9 shrink-0 place-items-center rounded-tile", t.tile)}>
            <Icon aria-hidden className="size-[18px]" />
          </span>
        </div>
        <p className="mt-1.5 truncate text-[0.8rem] text-muted">{label}</p>
        <div className="mt-4 flex items-center gap-3">
          <Meter value={bar} max={1} color={t.bar} className="h-1.5 flex-1" label={`${pct(bar)} ${barLabel}`} />
          <span className="text-[0.74rem] font-semibold tabular-nums text-midnight">{pct(bar)}</span>
        </div>
        <p className="mt-1.5 truncate text-[0.7rem] text-muted">{barLabel}</p>
      </Box>
    </Reveal>
  );
}

/* Encontro a encontro (barras finas) ----------------------------------------------------------------- */

type Metric = "words" | "distinct" | "newWords" | "perSentence" | "marks";
const METRICS: { id: Metric; label: string; title: string; fmt: (v: number) => string }[] = [
  { id: "words", label: "Palavras", title: "palavras que você usou", fmt: int },
  { id: "distinct", label: "Diferentes", title: "palavras diferentes", fmt: int },
  { id: "newWords", label: "Novas", title: "palavras usadas pela primeira vez", fmt: int },
  { id: "perSentence", label: "Por frase", title: "palavras em cada frase", fmt: n1 },
  { id: "marks", label: "Jeitos de dizer", title: "jeitos de dizer usados no encontro", fmt: int },
];


function PerSession({ rows }: { rows: SessionRow[] }) {
  const [metric, setMetric] = useState<Metric>("words");
  const m = METRICS.find((x) => x.id === metric)!;
  const vals = rows.map((x) => x[metric] as number | null);
  const known = vals.filter((v): v is number => v !== null);
  const k = Math.min(3, Math.floor(known.length / 2));
  const mean = (l: number[]) => l.reduce((a, b) => a + b, 0) / l.length;
  const first = k ? mean(known.slice(0, k)) : null;
  const last = k ? mean(known.slice(-k)) : null;
  const diff = first && last !== null ? (last - first) / first : null;

  return (
    <Box id="evoluindo" className="h-full">
      <BoxHead
        title="Encontro a encontro"
        sub={m.title}
        action={
          <label>
            <span className="sr-only">O que mostrar</span>
            <select value={metric} onChange={(e) => setMetric(e.target.value as Metric)} className="h-8 rounded-full border border-hairline bg-canvas px-3 text-[0.76rem] font-semibold text-midnight outline-none focus:border-purple/40">
              {METRICS.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.label}
                </option>
              ))}
            </select>
          </label>
        }
      />
      <ThinBars
        key={metric}
        items={rows.flatMap((x) => {
          const v = x[metric] as number | null;
          return v === null ? [] : [{ key: x.id, label: `${dateBR(x.date)} · ${x.title ?? "Encontro"}`, value: v, detail: plural(x.productions, "prática", "práticas") }];
        })}
        format={m.fmt}
        label={`${m.title} por encontro`}
        height={170}
      />
      <dl className="mt-3 grid grid-cols-3 gap-2 border-t border-hairline pt-3">
        <div>
          <dt className="text-[0.68rem] text-muted">{k ? `${k} primeiros` : "Primeiros"}</dt>
          <dd className="mt-0.5 text-[0.95rem] font-bold text-midnight">{first !== null ? m.fmt(first) : "—"}</dd>
        </div>
        <div>
          <dt className="text-[0.68rem] text-muted">{k ? `${k} últimos` : "Últimos"}</dt>
          <dd className="mt-0.5 text-[0.95rem] font-bold text-midnight">{last !== null ? m.fmt(last) : "—"}</dd>
        </div>
        <div>
          <dt className="text-[0.68rem] text-muted">Mudança</dt>
          <dd className={cn("mt-0.5 inline-flex items-center gap-0.5 text-[0.95rem] font-bold", diff === null ? "text-muted" : diff >= 0 ? "text-success" : "text-coral-deep")}>
            {diff === null ? "—" : (
              <>
                {diff >= 0 ? <ArrowUp aria-hidden className="size-3.5" /> : <ArrowDown aria-hidden className="size-3.5" />}
                {Math.round(Math.abs(diff) * 100)}%
              </>
            )}
          </dd>
        </div>
      </dl>
    </Box>
  );
}

/* Tabela dos encontros ------------------------------------------------------------------------------- */

function SessionsTable({ rows }: { rows: SessionRow[] }) {
  const [all, setAll] = useState(false);
  const list = [...rows].reverse();
  const shown = all ? list : list.slice(0, 7);
  return (
    <Box className="h-full">
      <BoxHead
        title="Seus encontros"
        sub={`${plural(rows.length, "encontro com prática", "encontros com prática")} neste período`}
        action={
          <Link href={journeyHref("encontros")} className="inline-flex items-center gap-1 text-[0.78rem] font-semibold text-purple hover:text-purple-deep">
            Ver todos <ArrowRight aria-hidden className="size-3.5" />
          </Link>
        }
      />
      {rows.length === 0 ? (
        <Empty>Nenhum encontro com prática neste período.</Empty>
      ) : (
        <div className="-mx-5 overflow-x-auto px-5 lg:-mx-6 lg:px-6">
          <table className="w-full min-w-[640px] text-[0.8rem]">
            <caption className="sr-only">Números de cada encontro, do mais recente para o mais antigo</caption>
            <thead>
              <tr className="text-left text-[0.7rem] font-semibold text-muted">
                <th scope="col" className="pb-2 pr-2">Nº</th>
                <th scope="col" className="pb-2 pr-3">Encontro</th>
                <th scope="col" className="pb-2 pl-3 text-right">Palavras</th>
                <th scope="col" className="pb-2 pl-3 text-right">Novas</th>
                <th scope="col" className="pb-2 pl-3 text-right">Mudança</th>
                <th scope="col" className="pb-2 pl-4">Jeitos de dizer</th>
                <th scope="col" className="pb-2 pl-4"><span className="sr-only">Abrir encontro</span></th>
              </tr>
            </thead>
            <tbody>
              {shown.map((x) => {
                const n = rows.indexOf(x) + 1;
                return (
                  <tr key={x.id} className="group border-t border-hairline">
                    <td className="py-2.5 pr-2 tabular-nums text-muted">{n}.</td>
                    <td className="max-w-72 py-2.5 pr-3">
                      <Link href={journeyHref("encontros", {}, `encontro-${x.date}`)} className="flex items-center gap-3">
                        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-surface text-[0.66rem] font-bold leading-none text-purple">
                          {x.date.slice(8, 10)}
                          <br />
                          {monthLabel(monthOf(x.date)).slice(0, 3)}
                        </span>
                        <span className="min-w-0">
                          <span className="block truncate font-semibold text-midnight group-hover:text-purple">{x.title ?? "Encontro"}</span>
                          <span className="flex items-center gap-1.5 text-[0.7rem] text-muted">
                            {x.forms.map((f) => (
                              <span key={f.form} className="inline-flex items-center gap-1">
                                <span aria-hidden className="size-1.5 rounded-full" style={{ background: kindColor[f.kind] }} />
                                {f.form}
                              </span>
                            ))}
                          </span>
                        </span>
                      </Link>
                    </td>
                    <td className="py-2.5 pl-3 text-right font-semibold tabular-nums text-midnight">{int(x.words)}</td>
                    <td className="py-2.5 pl-3 text-right tabular-nums text-ink">{int(x.newWords)}</td>
                    <td className="py-2.5 pl-3 text-right tabular-nums">
                      {x.deltaWords === null ? (
                        <span className="text-muted">—</span>
                      ) : (
                        <span className={x.deltaWords > 0 ? "text-success" : x.deltaWords < 0 ? "text-coral-deep" : "text-muted"}>
                          {x.deltaWords > 0 ? "+" : x.deltaWords < 0 ? "−" : ""}
                          {Math.abs(x.deltaWords)}
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 pl-4 text-ink">
                      <Ring value={x.marks / TOTAL_MARKS} label={`${x.marks} de ${TOTAL_MARKS} jeitos de dizer`} />
                    </td>
                    <td className="whitespace-nowrap py-2.5 pl-4 text-right">
                      <Link href={journeyHref("encontros", {}, `encontro-${x.date}`)} aria-label={`Ver o encontro de ${dateBR(x.date)}`} className="group inline-flex">
                        <OpenCue label="Ver encontro" />
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {list.length > 7 && (
            <button type="button" onClick={() => setAll((v) => !v)} className="mt-3 inline-flex items-center gap-1 text-[0.78rem] font-semibold text-purple hover:text-purple-deep">
              {all ? "Mostrar menos" : `Ver os ${list.length} encontros`}
              <ChevronDown aria-hidden className={cn("size-4 transition", all && "rotate-180")} />
            </button>
          )}
        </div>
      )}
      <HowCounted>
        <p><strong>Palavras</strong>: total de palavras das suas práticas no encontro. <strong>Novas</strong>: palavras que você usou pela primeira vez desde que começou. <strong>Mudança</strong>: quantas palavras a mais ou a menos que no encontro anterior. <strong>Jeitos de dizer</strong>: quantos dos {TOTAL_MARKS} que acompanhamos você usou no encontro.</p>
      </HowCounted>
    </Box>
  );
}

/* Atividades (como lista de tarefas) ---------------------------------------------------------------- */

function Tasks({ data, period }: { data: PathData; period: Period }) {
  const act = activitySummary(data, period.range);
  const done = data.activities.filter((a) => a.submittedOn && inRange(a.submittedOn, period.range)).sort((a, b) => b.submittedOn!.localeCompare(a.submittedOn!));
  const lessonsIn = data.courseLessons.filter((l) => inRange(l.completedOn, period.range)).length;
  const items = [...act.waiting.map((a) => ({ ...a, done: false })), ...done.map((a) => ({ ...a, overdue: false, done: true }))];
  return (
    <Box className="h-full">
      <BoxHead
        title="Atividades"
        sub={`${act.waiting.length} para fazer · ${act.delivered} entregues neste período`}
        action={
          <Link href={routes.platform.student.exercises} className="inline-flex items-center gap-1 text-[0.78rem] font-semibold text-purple hover:text-purple-deep">
            Abrir <ArrowRight aria-hidden className="size-3.5" />
          </Link>
        }
      />
      {data.focus && (
        <p className="mb-3 flex gap-2.5 rounded-tile bg-canvas/70 p-3 text-[0.8rem] leading-relaxed text-ink">
          <Compass aria-hidden className="mt-0.5 size-4 shrink-0 text-purple" />
          <span>
            <span className="font-semibold text-midnight">Foco atual:</span> {data.focus}
          </span>
        </p>
      )}
      {items.length ? (
        <ul className="divide-y divide-hairline">
          {items.slice(0, 7).map((a) => (
            <li key={a.id}>
              <Link href={routes.platform.student.exercise(a.id)} className="group flex items-center gap-3 py-2.5 text-[0.82rem] hover:text-purple">
                {a.done ? <CheckCircle2 aria-label="Entregue" className="size-[18px] shrink-0 text-success" /> : <Circle aria-label="Para fazer"className="size-[18px] shrink-0 text-muted" />}
                <span className={cn("min-w-0 flex-1 truncate", a.done ? "text-muted" : "font-semibold text-midnight")}>{a.title}</span>
                <span className={cn("inline-flex shrink-0 items-center gap-1 text-[0.7rem]", a.overdue ? "text-warning" : "text-muted")}>
                  {a.overdue && <AlertCircle aria-hidden className="size-3.5" />}
                  {a.done ? (a.reviewed ? "com comentários" : dateBR(a.submittedOn)) : a.dueOn ? (a.overdue ? `venceu em ${dateBR(a.dueOn)}` : `até ${dateBR(a.dueOn)}`) : "sem prazo"}
                </span>
                <OpenCue label={a.done ? "Ver" : "Fazer"} />
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <Empty>Quando a Vanessa publicar atividades, elas aparecem aqui.</Empty>
      )}
      {data.courses.length > 0 && (
        <div className="mt-4 border-t border-hairline pt-4">
          <p className="mb-3 flex items-center gap-2 text-[0.78rem] font-semibold text-midnight">
            <GraduationCap aria-hidden className="size-4 text-purple" /> Cursos
            {lessonsIn > 0 && <span className="font-normal text-muted">· {plural(lessonsIn, "aula concluída", "aulas concluídas")} neste período</span>}
          </p>
          <ul className="space-y-2.5">
            {data.courses.map((c) => (
              <li key={c.id} className="grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-1.5">
                <span className="truncate text-[0.8rem] font-semibold text-midnight">{c.title}</span>
                <span className="text-[0.72rem] tabular-nums text-muted">
                  {c.done}/{c.lessons}
                </span>
                <Meter value={c.done} max={c.lessons} className="col-span-2 h-1.5" />
              </li>
            ))}
          </ul>
        </div>
      )}
    </Box>
  );
}

/* Frequência ------------------------------------------------------------------------------------------ */

const eventDot: Record<DayEventKind, string> = { encontro: "bg-purple", producao: "bg-orange", entrega: "bg-[#1baf7a]", curso: "bg-[#2a78d6]" };

function Frequency({ data, period }: { data: PathData; period: Period }) {
  const r = period.range;
  const [selected, setSelected] = useState<string | null>(null);
  const events = useMemo(() => dayEvents(data, r), [data, r]);
  const days = useMemo(() => {
    const map = new Map<string, HeatDay>();
    for (const [date, list] of events)
      map.set(date, { date, count: list.length, title: dateBR(date), lines: list.map((e) => `${dayEventLabel[e.kind]}${e.kind === "encontro" || e.kind === "entrega" ? `: ${e.label}` : ""}`) });
    return map;
  }, [events]);
  const reg = regularity(data.sessions.map((s) => s.date), r);
  const months = monthsIn(r.from, r.to);
  const perMonth = months.map((m) => ({ month: m, label: monthLabel(m), Encontros: data.sessions.filter((s) => monthOf(s.date) === m).length }));
  const sessions = perMonth.reduce((a, m) => a + m.Encontros, 0);
  const sel = selected ? events.get(selected) : null;
  const stats = [
    { label: "Encontros por mês", value: months.length ? sessions / months.length : 0, fmt: n1 },
    { label: "Semanas com encontro", value: reg.weeks ? reg.weeksWithSession / reg.weeks : 0, fmt: pct },
    { label: "Mais semanas seguidas", value: reg.longestRun, fmt: (v: number) => `${int(v)} sem.` },
    { label: "Tempo entre encontros", value: reg.typicalGap ?? 0, fmt: (v: number) => (reg.typicalGap === null ? "—" : `${int(v)} dias`) },
    { label: "Maior pausa", value: reg.longestPause?.days ?? 0, fmt: (v: number) => (reg.longestPause ? `${int(v)} dias` : "—") },
    { label: "Último encontro", value: reg.sinceLast ?? 0, fmt: (v: number) => (reg.sinceLast === null ? "—" : `há ${int(v)} dias`) },
  ];

  return (
    <Reveal>
      <Box id="dedicacao">
        <BoxHead title="Seus dias de estudo" sub={`${plural(sessions, "encontro", "encontros")} · ${dateBR(r.from)} a ${dateBR(r.to)}`} action={<HeatLegend />} />
        <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-tile bg-hairline sm:grid-cols-3 xl:grid-cols-6">
          {stats.map((s) => (
            <div key={s.label} className="min-w-0 bg-canvas/60 px-4 py-3">
              <dt className="truncate text-[0.7rem] text-muted">{s.label}</dt>
              <dd className="mt-1 text-[1.15rem] font-bold leading-none text-midnight">
                <AnimatedNumber value={s.value} format={s.fmt} />
              </dd>
            </div>
          ))}
        </dl>
        <div className="mt-5 grid gap-6 xl:grid-cols-[1.6fr_1fr]">
          <div className="min-w-0">
            <FrequencyCalendar days={days} from={r.from} to={r.to} selected={selected} onSelect={setSelected} label="Calendário dos seus dias de estudo" />
            <div aria-live="polite">
              {sel && selected && (
                <div className="jx-fade mt-3 rounded-tile bg-canvas/70 p-3.5">
                  <div className="flex items-center justify-between gap-3">
                    <p className="text-[0.82rem] font-semibold text-midnight">{dateBR(selected)}</p>
                    <button type="button" onClick={() => setSelected(null)} className="text-[0.76rem] font-semibold text-purple hover:text-purple-deep">
                      Fechar
                    </button>
                  </div>
                  <ul className="mt-1.5 space-y-1">
                    {sel.map((e, i) => (
                      <li key={i}>
                        <Link
                          href={e.kind === "encontro" ? journeyHref("encontros", {}, `encontro-${e.ref}`) : e.kind === "producao" ? journeyHref("producoes") : e.kind === "entrega" ? routes.platform.student.exercise(e.ref) : routes.platform.student.courses}
                          className="flex items-center gap-2.5 rounded-md py-1 text-[0.82rem] text-ink hover:text-purple"
                        >
                          <span aria-hidden className={cn("size-2 shrink-0 rounded-full", eventDot[e.kind])} />
                          <span className="font-semibold">{dayEventLabel[e.kind]}</span>
                          <span className="truncate text-muted">{e.label}</span>
                          <ArrowUpRight aria-hidden className="ml-auto size-3.5 shrink-0" />
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </div>
          <div className="min-w-0">
            <p className="mb-2 text-[0.74rem] font-semibold text-muted">Encontros por mês</p>
            <MonthlyBars rows={perMonth} keys={["Encontros"]} colors={{ Encontros: "#6d3fc0" }} label="Encontros por mês" unit={["encontro", "encontros"]} height={170} />
          </div>
        </div>
        <HowCounted>
          <p>Cada quadrado é um dia; quanto mais escura a cor, mais coisas você fez nele (encontro, prática registrada por você, atividade entregue, aula de curso). Toque num dia para ver o que aconteceu. As semanas vão de segunda a domingo; “tempo entre encontros” é o intervalo mais comum, em dias, entre um encontro e outro. O tempo de estudo em minutos ainda não é registrado.</p>
        </HowCounted>
      </Box>
    </Reveal>
  );
}

/* Recursos da língua ----------------------------------------------------------------------------------- */

type SortKey = "share" | "productions" | "trend" | "first" | "last";

function MarksTable({ marks, today, period }: { marks: MarkStat[]; today: string; period: Period }) {
  const [group, setGroup] = useState<MarkGroup | "todos">("todos");
  const [sort, setSort] = useState<{ key: SortKey; desc: boolean }>({ key: "share", desc: true });
  const [open, setOpen] = useState<string | null>(null);
  const list = marks
    .filter((m) => group === "todos" || m.group === group)
    .sort((a, b) => {
      const v = (m: MarkStat) => (sort.key === "trend" ? (m.trend ? m.trend.after - m.trend.before : -9) : sort.key === "first" ? m.firstEver : sort.key === "last" ? m.last : m[sort.key]);
      const x = v(a);
      const y = v(b);
      return (x < y ? -1 : x > y ? 1 : 0) * (sort.desc ? -1 : 1);
    });
  const head = (key: SortKey, label: string, className?: string) => (
    <th scope="col" aria-sort={sort.key === key ? (sort.desc ? "descending" : "ascending") : "none"} className={cn("pb-2 font-semibold", className)}>
      <button type="button" onClick={() => setSort((s) => ({ key, desc: s.key === key ? !s.desc : true }))} className={cn("inline-flex items-center gap-1 hover:text-midnight", sort.key === key && "text-purple")}>
        {label}
        {sort.key === key && (sort.desc ? <ArrowDown aria-hidden className="size-3" /> : <ArrowUp aria-hidden className="size-3" />)}
      </button>
    </th>
  );
  const groupShort: Record<MarkGroup, string> = { organizacao: "Ligar ideias", frases: "Montar frases", interacao: "Conversar" };

  return (
    <Reveal>
      <Box id="consigo">
        <BoxHead
          title="O que você já usa em inglês"
          sub={`Você usou ${marks.length} de ${TOTAL_MARKS} jeitos de dizer nas suas práticas deste período`}
          action={<Segmented label="Grupo" value={group} onChange={setGroup} options={[{ id: "todos", label: "Todos" }, ...(["organizacao", "frases", "interacao"] as MarkGroup[]).map((g) => ({ id: g, label: groupShort[g] }))]} />}
        />
        {marks.length === 0 ? (
          <Empty>Nenhuma prática neste período.</Empty>
        ) : (
          <div className="-mx-5 overflow-x-auto px-5 lg:-mx-6 lg:px-6">
            <table className="w-full min-w-[820px] text-[0.8rem]">
              <caption className="sr-only">Jeitos de dizer: quanto aparecem nas suas práticas, como mudaram e uso por mês</caption>
              <thead>
                <tr className="text-left text-[0.7rem] text-muted">
                  <th scope="col" className="pb-2 pr-3 font-semibold">Jeito de dizer</th>
                  <th scope="col" className="pb-2 pr-3 font-semibold">Tipo</th>
                  {head("share", "Quanto aparece", "w-44")}
                  {head("productions", "Práticas", "pl-3 text-right")}
                  {head("trend", "Começo → agora", "pl-4")}
                  <th scope="col" className="pb-2 pl-3 font-semibold">Por mês</th>
                  {head("last", "Última vez", "pl-3 text-right")}
                </tr>
              </thead>
              <tbody>
                {list.map((m) => {
                  const active = open === m.id;
                  const maxMonth = Math.max(1, ...m.perMonth.map((x) => x.n));
                  const t = m.trend;
                  const diff = t ? Math.round((t.after - t.before) * 100) : 0;
                  return (
                    <Fragment key={m.id}>
                      <tr className={cn("cursor-pointer border-t border-hairline transition-colors", active ? "bg-surface" : "hover:bg-canvas/70")} onClick={() => setOpen(active ? null : m.id)}>
                        <th scope="row" className="py-2.5 pr-3 text-left font-normal">
                          <button
                            type="button"
                            aria-expanded={active}
                            className="flex items-center gap-2 text-left"
                            onClick={(e) => {
                              e.stopPropagation();
                              setOpen(active ? null : m.id);
                            }}
                          >
                            <ChevronDown aria-hidden className={cn("size-3.5 shrink-0 text-muted transition", active && "rotate-180 text-purple")} />
                            <span>
                              <span className="block font-semibold text-midnight">{m.label}</span>
                              <span className="block max-w-52 truncate text-[0.7rem] text-muted">{m.variants.slice(0, 4).join(" · ")}</span>
                              <span className="mt-0.5 block text-[0.7rem] font-semibold text-purple">{active ? "Esconder frases" : "Ver minhas frases"}</span>
                            </span>
                          </button>
                        </th>
                        <td className="py-2.5 pr-3 text-[0.72rem] text-muted">{groupShort[m.group]}</td>
                        <td className="py-2.5">
                          <div className="flex items-center gap-2.5">
                            <Meter value={m.share} max={1} className="h-1.5 flex-1" />
                            <span className="w-9 text-right font-semibold tabular-nums text-midnight">{pct(m.share)}</span>
                          </div>
                        </td>
                        <td className="py-2.5 pl-3 text-right tabular-nums text-ink">{m.productions}</td>
                        <td className="whitespace-nowrap py-2.5 pl-4 tabular-nums">
                          {t ? (
                            <span className="inline-flex items-center gap-1.5">
                              <span className="text-muted">{pct(t.before)}</span>
                              <ArrowRight aria-hidden className="size-3 text-muted" />
                              <span className="font-semibold text-midnight">{pct(t.after)}</span>
                              <span className={cn("rounded-full px-1.5 text-[0.66rem] font-bold", diff > 0 ? "bg-success-soft text-success" : diff < 0 ? "bg-warning-soft text-warning" : "bg-hairline text-muted")}>
                                {diff > 0 ? "+" : diff < 0 ? "−" : ""}
                                {Math.abs(diff)} pontos
                              </span>
                            </span>
                          ) : (
                            <span className="text-muted">—</span>
                          )}
                        </td>
                        <td className="py-2.5 pl-3">
                          <span className="flex h-6 items-end gap-[3px]" aria-label={m.perMonth.map((x) => `${monthLabel(x.month)}: ${x.n}`).join(", ")}>
                            {m.perMonth.slice(-12).map((x) => (
                              <span
                                key={x.month}
                                title={`${monthLabel(x.month)}: em ${x.n} de ${x.total} práticas`}
                                className={cn("w-[7px] rounded-[2px]", x.n ? "bg-purple" : "bg-hairline")}
                                style={{ height: x.n ? `${Math.max(20, (x.n / maxMonth) * 100)}%` : "12%" }}
                              />
                            ))}
                          </span>
                        </td>
                        <td className="whitespace-nowrap py-2.5 pl-3 text-right tabular-nums text-muted">
                          {dateBR(m.last)}
                          {period.previous && inRange(m.firstEver, period.range) && <span className="ml-1.5 rounded-full bg-orange/12 px-1.5 text-[0.64rem] font-bold text-orange-deep">novo</span>}
                          {notBack(m, today) && <span className="ml-1.5 rounded-full bg-hairline px-1.5 text-[0.64rem] font-bold text-muted">não voltou</span>}
                        </td>
                      </tr>
                      {active && (
                        <tr className="bg-surface/50">
                          <td colSpan={7} className="px-3 pb-4">
                            <EvidenceList mark={m} />
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <HowCounted>
          <p><strong>Quanto aparece</strong>: em quantas das suas práticas deste período esse jeito de dizer aparece (40% = em 4 de cada 10). <strong>Começo → agora</strong>: a mesma conta nas práticas mais antigas e nas mais recentes do período, divididas ao meio (a mudança é em pontos de porcentagem; precisa de pelo menos 4 práticas). <strong>Por mês</strong>: em quantas práticas de cada mês ele apareceu.</p>
          <p>Procuramos pelas palavras de cada frase (“Mostrar contraste” procura <em>but, however, although…</em>). Não é nota nem nível: toque numa linha para ler as suas frases. “Não voltou” = apareceu em uma única prática, há mais de {NOT_BACK_DAYS} dias.</p>
        </HowCounted>
      </Box>
    </Reveal>
  );
}

export function EvidenceList({ mark, limit = 6 }: { mark: MarkUse; limit?: number }) {
  const [all, setAll] = useState(false);
  const list = [...mark.evidence].reverse();
  const shown = all ? list : list.slice(0, limit);
  return (
    <div className="jx-fade mt-3 rounded-tile bg-card p-4 shadow-card">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="text-[0.82rem] font-semibold text-midnight">
          {mark.label}: {plural(mark.evidence.length, "frase sua", "frases suas")}
        </p>
        <p className="text-[0.72rem] text-muted">
          primeira vez em {dateBR(mark.firstEver)} · {plural(mark.forms.length, "expressão", "expressões")} ({mark.forms.join(", ")})
        </p>
      </div>
      <ol className="mt-2 divide-y divide-hairline">
        {shown.map((e, i) => (
          <li key={`${e.productionId}-${i}`} className="grid gap-1 py-2 sm:grid-cols-[8rem_1fr] sm:gap-3">
            <p className="text-[0.7rem] font-semibold text-purple sm:pt-0.5">
              {dateBR(e.date)} · {e.form}
            </p>
            <p className="text-[0.86rem] leading-relaxed text-ink">
              <Highlight text={e.sentence} found={e.found} />
            </p>
          </li>
        ))}
      </ol>
      {list.length > limit && (
        <button type="button" onClick={() => setAll((v) => !v)} className="mt-2 text-[0.78rem] font-semibold text-purple hover:text-purple-deep">
          {all ? "Mostrar menos" : `Ver todas as ${list.length}`}
        </button>
      )}
    </div>
  );
}

/* Pontos para retomar ---------------------------------------------------------------------------------- */

function Reinforce({ data, period, marks }: { data: PathData; period: Period; marks: MarkStat[] }) {
  const back = marks.filter((m) => notBack(m, data.today));
  const falling = marks.filter((m) => m.trend && m.trend.after < m.trend.before).sort((a, b) => a.trend!.after - a.trend!.before - (b.trend!.after - b.trend!.before));
  const missing = MARKS.filter((m) => !marks.some((x) => x.id === m.id));
  const revisedIn = data.productions.filter((p) => p.revisions.length && inRange(p.date, period.range));
  const kept = revisedIn
    .map((p) => keptWords(p.content, p.revisions[0].content))
    .filter((k): k is NonNullable<typeof k> => !!k)
    .reduce((a, k) => ({ kept: a.kept + k.kept, total: a.total + k.total }), { kept: 0, total: 0 });
  const rows = [
    { label: "Que você usou menos ultimamente", n: falling.length, detail: falling.slice(0, 4).map((m) => `${m.label} (${pct(m.trend!.before)} → ${pct(m.trend!.after)})`).join(", ") },
    { label: "Apareceram uma vez e não voltaram", n: back.length, detail: back.map((m) => `${m.label} (${dateBR(m.last)})`).join(", ") },
    { label: "Que ainda não apareceram neste período", n: missing.length, detail: missing.map((m) => m.label).join(", ") },
  ];
  return (
    <Reveal>
      <Box id="reforcar" className="h-full">
        <BoxHead title="O que vale praticar de novo" sub="o que seus registros mostram que vale voltar a usar" />
        <dl className="divide-y divide-hairline text-[0.82rem]">
          {rows.map((x) => (
            <div key={x.label} className="grid grid-cols-[1fr_auto] items-start gap-3 py-3 first:pt-0">
              <dt className="min-w-0">
                <span className="block font-semibold text-midnight">{x.label}</span>
                <span className="block text-[0.74rem] leading-relaxed text-muted">{x.detail || "Nenhum"}</span>
              </dt>
              <dd className="text-[1.2rem] font-bold text-midnight">{x.n}</dd>
            </div>
          ))}
          <div className="grid grid-cols-[1fr_auto] items-start gap-3 pt-3">
            <dt className="min-w-0">
              <span className="block font-semibold text-midnight">Palavras suas que ficaram na versão revisada</span>
              <span className="block text-[0.74rem] text-muted">{kept.total ? `${kept.kept} de ${kept.total} palavras, em ${plural(revisedIn.length, "prática", "práticas")}` : "Nenhuma versão revisada neste período"}</span>
              {kept.total > 0 && (
                <Link href={journeyHref("linguagem", {}, "revisoes")} className="mt-1 inline-flex items-center gap-1 text-[0.74rem] font-semibold text-purple hover:text-purple-deep">
                  Ver o que mudou <ArrowRight aria-hidden className="size-3" />
                </Link>
              )}
            </dt>
            <dd className="text-[1.2rem] font-bold text-midnight">{kept.total ? pct(kept.kept / kept.total) : "—"}</dd>
          </div>
        </dl>
        <HowCounted>
          <p>Vem da tabela de jeitos de dizer e das versões que a Vanessa revisou. As dificuldades que ela percebe em aula aparecem aqui quando ela as publicar.</p>
        </HowCounted>
      </Box>
    </Reveal>
  );
}

/* Marcos -------------------------------------------------------------------------------------------------- */

function Moments({ data, period }: { data: PathData; period: Period }) {
  const list = useMemo(() => momentsOf(data, data.productions).filter((m) => inRange(m.date, period.range)).reverse(), [data, period.range]);
  const [all, setAll] = useState(false);
  const shown = all ? list : list.slice(0, 6);
  return (
    <Reveal delay={80}>
      <Box id="marcos" className="h-full">
        <BoxHead
          title="Momentos importantes"
          sub={plural(list.length, "momento neste período", "momentos neste período")}
          action={
            <span className="flex items-center gap-3 text-[0.7rem] text-muted">
              <span className="inline-flex items-center gap-1.5"><span className="size-2 rounded-full bg-orange" /> Vanessa</span>
              <span className="inline-flex items-center gap-1.5"><span className="size-2 rounded-full bg-purple" /> Registros</span>
            </span>
          }
        />
        {list.length === 0 ? (
          <Empty>Nenhum momento importante neste período.</Empty>
        ) : (
          <ol className="relative space-y-3 before:absolute before:bottom-1 before:left-[5px] before:top-1 before:w-px before:bg-hairline">
            {shown.map((m) => (
              <li key={m.id} className="relative pl-6">
                <span aria-hidden className={cn("absolute left-0 top-1.5 size-[11px] rounded-full ring-2 ring-card", m.origin === "vanessa" ? "bg-orange" : "bg-purple")} />
                <p className="text-[0.7rem] font-semibold text-muted">{dateBR(m.date)}</p>
                {m.href ? (
                  <Link href={journeyHref(m.href.view, m.href.params, m.href.hash)} className="group inline-flex flex-wrap items-center gap-x-3 text-[0.86rem] font-semibold leading-snug text-midnight hover:text-purple">
                    {m.title}
                    <OpenCue label="Abrir" />
                  </Link>
                ) : (
                  <p className="text-[0.86rem] font-semibold leading-snug text-midnight">{m.title}</p>
                )}
                {m.body && m.origin === "vanessa" && <p className="mt-0.5 line-clamp-2 text-[0.78rem] leading-relaxed text-muted">{m.body}</p>}
              </li>
            ))}
          </ol>
        )}
        {list.length > 6 && (
          <button type="button" onClick={() => setAll((v) => !v)} className="mt-3 inline-flex items-center gap-1 text-[0.8rem] font-semibold text-purple hover:text-purple-deep">
            {all ? "Mostrar menos" : `Ver os ${list.length}`}
            <ChevronDown aria-hidden className={cn("size-4 transition", all && "rotate-180")} />
          </button>
        )}
      </Box>
    </Reveal>
  );
}
