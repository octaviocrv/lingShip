"use client";

import { useState } from "react";
import { ArrowRight } from "lucide-react";
import { dateBR } from "@/lib/format";
import { durationLabel } from "./insights";

export type ComparableItem = {
  id: string;
  date: string;
  form: string;
  sessionTitle: string | null;
  content: string;
  words: number;
};

const selectClass =
  "h-10 w-full rounded-tile border border-hairline bg-snow/60 px-3 text-[0.82rem] text-ink outline-none focus:border-purple/40 focus:bg-card";

/**
 * Duas produções lado a lado. Não há nota nem "melhorou X%": o aluno lê as duas e percebe
 * sozinho o que mudou. Os únicos números são fatos (data, extensão, distância no tempo).
 */
export function Comparison({ items, initial }: { items: ComparableItem[]; initial: [string, string] }) {
  const [aId, setA] = useState(initial[0]);
  const [bId, setB] = useState(initial[1]);
  const a = items.find((i) => i.id === aId) ?? items[0];
  const b = items.find((i) => i.id === bId) ?? items.at(-1)!;
  const [older, newer] = a.date <= b.date ? [a, b] : [b, a];

  const option = (i: ComparableItem) => `${dateBR(i.date)} · ${i.form}${i.sessionTitle ? ` · ${i.sessionTitle}` : ""}`;

  return (
    <div>
      <div className="grid gap-3 md:grid-cols-[1fr_auto_1fr] md:items-end">
        <label className="block">
          <span className="mb-1.5 block text-[0.74rem] font-semibold text-muted">Uma produção</span>
          <select className={selectClass} value={aId} onChange={(e) => setA(e.target.value)}>
            {items.map((i) => (
              <option key={i.id} value={i.id}>
                {option(i)}
              </option>
            ))}
          </select>
        </label>
        <ArrowRight aria-hidden className="mx-auto hidden size-4 text-muted md:mb-3 md:block" />
        <label className="block">
          <span className="mb-1.5 block text-[0.74rem] font-semibold text-muted">Outra produção</span>
          <select className={selectClass} value={bId} onChange={(e) => setB(e.target.value)}>
            {items.map((i) => (
              <option key={i.id} value={i.id}>
                {option(i)}
              </option>
            ))}
          </select>
        </label>
      </div>

      {older.id !== newer.id && (
        <p className="mt-4 text-[0.82rem] text-muted">
          {durationLabel(older.date, newer.date) === "menos de um mês"
            ? "Produzidas com menos de um mês de diferença."
            : `${durationLabel(older.date, newer.date)} entre uma e outra.`}
        </p>
      )}

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        {[older, newer].map((item, index) => (
          <section key={`${item.id}-${index}`} className="flex min-w-0 flex-col rounded-tile bg-canvas/70 p-4">
            <header className="mb-3">
              <p className="text-[0.7rem] font-bold uppercase tracking-[0.14em] text-purple">{index === 0 ? "Antes" : "Depois"}</p>
              <p className="mt-1 font-serif text-[1.05rem] font-semibold leading-snug text-midnight">
                {item.sessionTitle ?? item.form}
              </p>
              <p className="mt-0.5 text-[0.76rem] text-muted">
                {dateBR(item.date)} · {item.form} · {item.words} palavras
              </p>
            </header>
            <div className="max-h-80 overflow-y-auto pr-1">
              <p className="whitespace-pre-line text-[0.9rem] leading-relaxed text-ink">{item.content}</p>
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
