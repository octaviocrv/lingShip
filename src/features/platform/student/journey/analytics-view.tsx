"use client";

import { useMemo } from "react";
import { periodOf, type PathData } from "./analytics";
import { LanguageView } from "./language-view";
import { Panorama } from "./panorama";
import { usePeriod } from "./period";

/**
 * Panorama e Linguagem com o mesmo período: o filtro fica numa linha só, acima de tudo o que ele
 * afeta, e todos os números e gráficos são recalculados juntos (sem ida ao servidor).
 */
export function JourneyAnalytics({ data, view }: { data: PathData; view: "visao" | "linguagem" }) {
  const [periodId] = usePeriod();
  const period = useMemo(() => periodOf(data, periodId), [data, periodId]);
  return (
    <div key={view} className="jx-view">
      {view === "visao" ? <Panorama data={data} period={period} /> : <LanguageView data={data} period={period} />}
    </div>
  );
}
