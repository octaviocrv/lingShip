"use client";

import { createContext, useContext } from "react";

/** Abas da ficha do aluno. A barra fica fixa no modal; o conteúdo da aba ativa rola no corpo. */
export const sheetTabs = [
  ["visao", "Visão geral"],
  ["aulas", "Aulas"],
  ["encontros", "Encontros"],
  ["materiais", "Materiais e atividades"],
  ["revisao", "Revisão"],
  ["evolucao", "Evolução"],
] as const;

export type SheetTab = (typeof sheetTabs)[number][0];

type SheetState = {
  active: SheetTab;
  setActive: (tab: SheetTab) => void;
  /** próxima aula não cancelada do aluno (ISO) */
  nextLessonAt: string | null;
};

export const SheetContext = createContext<SheetState | null>(null);

export function useSheet(): SheetState {
  const ctx = useContext(SheetContext);
  if (!ctx) throw new Error("useSheet precisa estar dentro da ficha do aluno.");
  return ctx;
}
