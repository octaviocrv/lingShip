import type { Metadata } from "next";
import type { ReactNode } from "react";
import { isDemo } from "@/config/env";
import { DemoBar } from "@/features/demo/demo-bar";
import { siteConfig } from "@/config/site";

export const metadata: Metadata = {
  title: {
    template: `%s · ${siteConfig.name}`,
    default: `Plataforma · ${siteConfig.name}`,
  },
  description: "Plataforma de estudo da Lingship: aulas, materiais e seu percurso em inglês.",
  // área privada: fora dos buscadores
  robots: { index: false, follow: false },
};

/**
 * Plataforma (área do aluno e painel da professora). O acesso é conferido no proxy
 * (sessão) e em cada área (requireRole). A faixa de demonstração só existe no modo demo.
 */
export default function PlatformLayout({ children }: { children: ReactNode }) {
  return (
    <>
      {isDemo && <DemoBar />}
      {children}
    </>
  );
}
