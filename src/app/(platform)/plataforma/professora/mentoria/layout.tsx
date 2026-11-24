import type { ReactNode } from "react";
import { DemoOnly } from "@/features/platform/pending/demo-only";

/** Módulo ainda sem dados reais: só aparece no modo demonstração (ver features/platform/pending). */
export default function Layout({ children }: { children: ReactNode }) {
  return <DemoOnly module="teacher-mentoring">{children}</DemoOnly>;
}
