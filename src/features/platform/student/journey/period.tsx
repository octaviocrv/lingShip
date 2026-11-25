"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback } from "react";
import { BarChart3, BookOpen, CalendarDays, Camera, GitCompareArrows, Languages, MessageSquareText, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/cn";
import { isPeriod, PERIODS, type PeriodId } from "./analytics";

export type JourneyView = "visao" | "linguagem" | "antes" | "encontros" | "producoes" | "caderno" | "leituras";

export const VIEWS: { id: JourneyView; label: string; icon: LucideIcon; analytic?: boolean }[] = [
  { id: "visao", label: "Panorama", icon: BarChart3, analytic: true },
  { id: "linguagem", label: "Linguagem", icon: Languages, analytic: true },
  { id: "antes", label: "Antes e agora", icon: GitCompareArrows },
  { id: "encontros", label: "Encontros", icon: CalendarDays },
  { id: "producoes", label: "Produções", icon: MessageSquareText },
  { id: "caderno", label: "Caderno", icon: Camera },
  { id: "leituras", label: "Leituras e vídeos", icon: BookOpen },
];

/**
 * O período fica na URL (?periodo=6m) para sobreviver à troca de aba e ao recarregar. A troca usa
 * a History API, que o Next sincroniza com useSearchParams sem buscar nada no servidor: os números
 * mudam na hora e animam a partir do valor anterior.
 */
export function usePeriod(): [PeriodId, (p: PeriodId) => void] {
  const params = useSearchParams();
  const raw = params.get("periodo");
  const period: PeriodId = isPeriod(raw) ? raw : "tudo";
  const set = useCallback(
    (p: PeriodId) => {
      const next = new URLSearchParams(window.location.search);
      if (p === "tudo") next.delete("periodo");
      else next.set("periodo", p);
      const qs = next.toString();
      window.history.replaceState(null, "", `${window.location.pathname}${qs ? `?${qs}` : ""}`);
    },
    [],
  );
  return [period, set];
}

/** Filtro de período para o cabeçalho da página (lê e grava o mesmo ?periodo= da URL). */
export function PeriodControl() {
  const [value, set] = usePeriod();
  return <PeriodFilter value={value} onChange={set} rangeLabel="" />;
}

export function PeriodFilter({ value, onChange, rangeLabel }: { value: PeriodId; onChange: (p: PeriodId) => void; rangeLabel: string }) {
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
      <div role="radiogroup" aria-label="Período" className="relative inline-flex rounded-full bg-card p-1 shadow-card">
        {PERIODS.map((p) => {
          const active = p.id === value;
          return (
            <button
              key={p.id}
              type="button"
              role="radio"
              aria-checked={active}
              title={p.label}
              onClick={() => onChange(p.id)}
              className={cn(
                "relative rounded-full px-3.5 py-1.5 text-[0.8rem] font-semibold transition-colors duration-300",
                active ? "bg-midnight text-snow" : "text-midnight hover:bg-surface",
              )}
            >
              {p.short}
            </button>
          );
        })}
      </div>
      {rangeLabel && (
        <p className="text-[0.76rem] text-muted" aria-live="polite">
          {rangeLabel}
        </p>
      )}
    </div>
  );
}

export function journeyHref(view: JourneyView, params: Record<string, string | undefined> = {}, hash?: string, keep?: URLSearchParams | null) {
  const qs = new URLSearchParams();
  if (view !== "visao") qs.set("ver", view);
  const periodo = keep?.get("periodo");
  if (periodo && VIEWS.find((v) => v.id === view)?.analytic) qs.set("periodo", periodo);
  for (const [k, v] of Object.entries(params)) if (v) qs.set(k, v);
  const query = qs.toString();
  return `/plataforma/aluno/percurso${query ? `?${query}` : ""}${hash ? `#${hash}` : ""}`;
}

/** Abas do percurso. Guarda o período ao ir de uma aba de análise para outra. */
export function JourneyTabs({ view, counts }: { view: JourneyView; counts: Partial<Record<JourneyView, number>> }) {
  const params = useSearchParams();
  return (
    <nav aria-label="Seções do percurso" className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1 no-scrollbar">
      {VIEWS.map((v) => {
        const active = v.id === view;
        const n = counts[v.id];
        return (
          <Link
            key={v.id}
            href={journeyHref(v.id, {}, undefined, params)}
            aria-current={active ? "page" : undefined}
            scroll={false}
            className={cn(
              "inline-flex shrink-0 items-center gap-2 rounded-full px-4 py-2.5 text-[0.84rem] font-semibold transition-[background-color,color,box-shadow] duration-300",
              active ? "bg-midnight text-snow shadow-card" : "bg-card text-midnight shadow-card hover:bg-surface",
            )}
          >
            <v.icon aria-hidden className="size-4" />
            {v.label}
            {n !== undefined && <span className={cn("rounded-full px-1.5 text-[0.7rem]", active ? "bg-snow/15" : "bg-surface text-purple")}>{n}</span>}
          </Link>
        );
      })}
    </nav>
  );
}
