import type { ProductionKind } from "@/domain/types";

/** A cor acompanha o tipo de produção em todos os painéis. */
export const kindColor: Record<ProductionKind, string> = {
  speaking: "#6d3fc0",
  writing: "#eb6834",
  retelling: "#1baf7a",
  argument: "#2a78d6",
  storytelling: "#eda100",
  listening: "#e87ba4",
  other: "#9a90a6",
};
