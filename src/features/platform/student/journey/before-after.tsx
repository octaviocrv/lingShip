"use client";

import { useMemo, useState } from "react";
import { ArrowRight, Shuffle } from "lucide-react";
import { dateBR } from "@/lib/format";
import { cn } from "@/lib/cn";
import { daysBetween, markUses, textStats, type PathData } from "./analytics";
import { HowCounted, Panel, PanelHead } from "./shared";
import { kindColor } from "./viz";

const selectClass =
  "h-11 w-full min-w-0 rounded-tile border border-hairline bg-snow/60 px-3 text-[0.84rem] text-ink outline-none transition focus:border-purple/40 focus:bg-card";

function gapLabel(a: string, b: string) {
  const d = Math.abs(daysBetween(a, b));
  if (d < 31) return d <= 1 ? "Feitas no mesmo dia ou em dias seguidos" : `${d} dias entre uma e outra`;
  const m = Math.round(d / 30.44);
  return m < 12 ? `${m} ${m === 1 ? "mês" : "meses"} entre uma e outra` : `${Math.floor(m / 12)} ${m >= 24 ? "anos" : "ano"}${m % 12 ? ` e ${m % 12} ${m % 12 === 1 ? "mês" : "meses"}` : ""} entre uma e outra`;
}

/**
 * Duas produções lado a lado. Sem nota e sem "melhorou X%": só fatos de cada texto (data,
 * extensão, frases, recursos que aparecem) e o texto inteiro, para o aluno ler e perceber.
 */
export function BeforeAfter({ data, initial }: { data: PathData; initial: { a?: string; b?: string } }) {
  const items = useMemo(() => data.productions.filter((p) => p.date).sort((x, y) => x.date!.localeCompare(y.date!)), [data.productions]);
  const suggested = useMemo(() => {
    const first = items[0];
    if (!first) return null;
    const later = items.filter((p) => p.kind === first.kind && p.date! > first.date!).reverse();
    return [first.id, (later.find((p) => p.tags.some((t) => first.tags.includes(t))) ?? later[0] ?? items.at(-1)!).id] as const;
  }, [items]);
  const valid = (id?: string) => (id && items.some((p) => p.id === id) ? id : undefined);
  const [aId, setA] = useState(valid(initial.a) ?? suggested?.[0] ?? "");
  const [bId, setB] = useState(valid(initial.b) ?? suggested?.[1] ?? "");

  if (items.length < 2) {
    return (
      <Panel>
        <PanelHead question="Antes e agora" title="Ainda não há práticas suficientes para comparar" />
        <p className="text-[0.86rem] text-muted">Quando você tiver duas práticas com data, poderá ver as duas lado a lado aqui.</p>
      </Panel>
    );
  }

  const a = items.find((p) => p.id === aId) ?? items[0];
  const b = items.find((p) => p.id === bId) ?? items.at(-1)!;
  const [older, newer] = a.date! <= b.date! ? [a, b] : [b, a];
  const sides = [older, newer].map((p) => ({ p, s: textStats(p.content), marks: markUses([p], data.productions) }));
  const olderMarks = new Set(sides[0].marks.map((m) => m.id));
  const newerMarks = new Set(sides[1].marks.map((m) => m.id));
  const option = (p: (typeof items)[number]) => `${dateBR(p.date)} · ${p.form}${p.title && p.title.toLowerCase() !== p.form.toLowerCase() ? ` · ${p.title}` : ""}`;
  const shuffle = () => {
    const sameKind = items.filter((p) => p.kind === older.kind);
    const pool = sameKind.length > 2 ? sameKind : items;
    setA(pool[0].id);
    setB(pool[Math.max(1, Math.floor(pool.length * (0.5 + Math.random() * 0.5)) - 1)].id);
  };

  const rows: { label: string; v: (s: (typeof sides)[number]) => string }[] = [
    { label: "Palavras", v: (x) => x.s.words.toLocaleString("pt-BR") },
    { label: "Palavras diferentes", v: (x) => x.s.distinct.toLocaleString("pt-BR") },
    { label: "Frases", v: (x) => x.s.sentences.toLocaleString("pt-BR") },
    { label: "Palavras em cada frase", v: (x) => (x.s.perSentence ? x.s.perSentence.toLocaleString("pt-BR", { maximumFractionDigits: 1 }) : "—") },
    { label: "Jeitos de dizer encontrados", v: (x) => String(x.marks.length) },
  ];

  return (
    <div className="space-y-5">
      <Panel>
        <PanelHead
          question="Antes e agora"
          title="Duas práticas suas, lado a lado"
          action={
            <button type="button" onClick={shuffle} className="inline-flex items-center gap-1.5 rounded-full bg-surface px-3.5 py-2 text-[0.78rem] font-semibold text-purple transition hover:bg-lilac">
              <Shuffle aria-hidden className="size-3.5" /> Outro par
            </button>
          }
        />
        <div className="grid gap-3 md:grid-cols-[1fr_auto_1fr] md:items-end">
          <label className="block min-w-0">
            <span className="mb-1.5 block text-[0.74rem] font-semibold text-muted">Uma prática</span>
            <select className={selectClass} value={a.id} onChange={(e) => setA(e.target.value)}>
              {items.map((p) => (
                <option key={p.id} value={p.id}>
                  {option(p)}
                </option>
              ))}
            </select>
          </label>
          <ArrowRight aria-hidden className="mx-auto hidden size-4 text-muted md:mb-3.5 md:block" />
          <label className="block min-w-0">
            <span className="mb-1.5 block text-[0.74rem] font-semibold text-muted">Outra prática</span>
            <select className={selectClass} value={b.id} onChange={(e) => setB(e.target.value)}>
              {items.map((p) => (
                <option key={p.id} value={p.id}>
                  {option(p)}
                </option>
              ))}
            </select>
          </label>
        </div>

        {older.id !== newer.id && <p className="mt-4 text-[0.82rem] text-muted">{gapLabel(older.date!, newer.date!)}.</p>}

        <div className="-mx-5 mt-4 overflow-x-auto px-5 lg:-mx-6 lg:px-6">
          <table className="w-full min-w-[420px] text-[0.82rem]">
            <thead>
              <tr className="text-left text-[0.72rem] text-muted">
                <th scope="col" className="pb-2 font-semibold">O que comparamos</th>
                <th scope="col" className="pb-2 text-right font-semibold">Antes · {dateBR(older.date)}</th>
                <th scope="col" className="pb-2 text-right font-semibold">Depois · {dateBR(newer.date)}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.label} className="border-t border-hairline">
                  <th scope="row" className="py-2 text-left font-medium text-ink">{row.label}</th>
                  <td className="py-2 text-right tabular-nums text-midnight">{row.v(sides[0])}</td>
                  <td className="py-2 text-right font-semibold tabular-nums text-midnight">{row.v(sides[1])}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>

      <div className="grid gap-5 lg:grid-cols-2">
        {sides.map(({ p, marks }, i) => {
          const other = i === 0 ? newerMarks : olderMarks;
          return (
            <Panel key={`${p.id}-${i}`} className="jx-fade flex min-w-0 flex-col">
              <header className="mb-3">
                <p className="text-[0.7rem] font-bold uppercase tracking-[0.14em] text-purple">{i === 0 ? "Antes" : "Depois"}</p>
                <p className="mt-1 flex items-center gap-2 font-serif text-[1.08rem] font-semibold leading-snug text-midnight">
                  <span aria-hidden className="size-2.5 shrink-0 rounded-full" style={{ background: kindColor[p.kind] }} />
                  {p.title && p.title.toLowerCase() !== p.form.toLowerCase() ? p.title : p.form}
                </p>
                <p className="mt-0.5 text-[0.76rem] text-muted">
                  {dateBR(p.date)} · {p.form}
                </p>
              </header>
              {marks.length > 0 && (
                <ul className="mb-3 flex flex-wrap gap-1.5">
                  {marks.map((m) => {
                    const only = !other.has(m.id);
                    return (
                      <li
                        key={m.id}
                        className={cn("rounded-full px-2 py-0.5 text-[0.7rem] font-semibold", only ? (i === 1 ? "bg-orange/12 text-orange-deep" : "bg-surface text-purple") : "bg-canvas text-muted")}
                        title={m.variants.join(", ")}
                      >
                        {m.label}
                        {only && i === 1 ? " · só aqui" : ""}
                      </li>
                    );
                  })}
                </ul>
              )}
              <div className="max-h-[28rem] flex-1 overflow-y-auto rounded-tile bg-canvas/70 p-4">
                <p className="whitespace-pre-line text-[0.92rem] leading-relaxed text-ink">{p.content}</p>
              </div>
            </Panel>
          );
        })}
      </div>
      <HowCounted className="px-1">
        <p>Os números são contagens de cada texto. “Só aqui” marca um jeito de dizer que aparece na prática mais recente e não aparecia na outra. Os textos estão exatamente como foram registrados.</p>
      </HowCounted>
    </div>
  );
}
