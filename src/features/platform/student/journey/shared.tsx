"use client";

import type { ReactNode } from "react";
import { Info } from "lucide-react";
import { cn } from "@/lib/cn";

/*
 * Moldura comum dos blocos do percurso: uma pergunta do aluno como sobretítulo, um título e,
 * quando há número, o "Como contamos" com o critério em uma ou duas frases.
 */

export function Panel({ id, className, children, tone = "card" }: { id?: string; className?: string; children: ReactNode; tone?: "card" | "dark" }) {
  return (
    <section
      id={id}
      className={cn(
        "min-w-0 scroll-mt-24 rounded-box p-5 shadow-card lg:p-6",
        tone === "dark" ? "bg-midnight text-snow" : "bg-card",
        className,
      )}
    >
      {children}
    </section>
  );
}

export function PanelHead({ question, title, action, className }: { question?: string; title: ReactNode; action?: ReactNode; className?: string }) {
  return (
    <header className={cn("mb-5 flex flex-wrap items-start justify-between gap-x-4 gap-y-3", className)}>
      <div className="min-w-0">
        {question && <p className="text-[0.7rem] font-bold uppercase tracking-[0.14em] text-purple">{question}</p>}
        <h2 className="mt-1 font-serif text-[1.22rem] font-semibold leading-snug text-midnight">{title}</h2>
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </header>
  );
}

/** Critério do número, sempre a um clique (nunca escondido em dica). */
export function HowCounted({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <details className={cn("group mt-4 text-[0.76rem] leading-relaxed text-muted", className)}>
      <summary className="inline-flex cursor-pointer list-none items-center gap-1.5 rounded-md font-semibold text-purple hover:text-purple-deep [&::-webkit-details-marker]:hidden">
        <Info aria-hidden className="size-3.5" />
        Como contamos
      </summary>
      <div className="jx-fade mt-2 space-y-1.5 border-l-2 border-hairline pl-3">{children}</div>
    </details>
  );
}

/** Número + rótulo, alinhados, sem caixa própria (vive dentro de um bloco maior). */
export function Figure({ label, value, detail, className }: { label: ReactNode; value: ReactNode; detail?: ReactNode; className?: string }) {
  return (
    <div className={cn("min-w-0", className)}>
      <dt className="text-[0.74rem] font-semibold text-muted">{label}</dt>
      <dd className="mt-1 font-serif text-[1.45rem] font-semibold leading-none text-midnight">{value}</dd>
      {detail && <dd className="mt-1.5 text-[0.72rem] leading-snug text-muted">{detail}</dd>}
    </div>
  );
}

/** Seletor segmentado pequeno (troca de medida dentro de um bloco). */
export function Segmented<T extends string>({ options, value, onChange, label }: { options: { id: T; label: string }[]; value: T; onChange: (v: T) => void; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex rounded-full bg-canvas p-1">
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          role="radio"
          aria-checked={o.id === value}
          onClick={() => onChange(o.id)}
          className={cn(
            "rounded-full px-3 py-1 text-[0.76rem] font-semibold transition-colors duration-300",
            o.id === value ? "bg-card text-midnight shadow-card" : "text-muted hover:text-midnight",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** Destaca, na frase do aluno, os trechos encontrados (o texto não muda). */
export function Highlight({ text, found }: { text: string; found: string[] }) {
  const parts = found.filter((f) => f !== "?");
  if (!parts.length) return <>{text}</>;
  const re = new RegExp(`(${[...new Set(parts)].map((p) => p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})`, "gi");
  return (
    <>
      {text.split(re).map((piece, i) =>
        i % 2 ? (
          <mark key={i} className="rounded-[3px] bg-lilac px-0.5 font-semibold text-midnight">
            {piece}
          </mark>
        ) : (
          <span key={i}>{piece}</span>
        ),
      )}
    </>
  );
}

export const plural = (n: number, one: string, many: string) => `${n.toLocaleString("pt-BR")} ${n === 1 ? one : many}`;
