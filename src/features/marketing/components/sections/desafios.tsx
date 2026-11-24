"use client";

import { useState } from "react";
import { Carousel } from "@/components/ui/carousel";
import { GRID_LG } from "@/components/ui/carousel-grid";
import { Container, IconBadge, SectionHeading } from "@/components/ui/primitives";
import { categorias, praticas, praticasSection } from "@/features/marketing/content/desafios";
import { cn } from "@/lib/cn";

type Filtro = (typeof categorias)[number];

/** Práticas de língua em uso: filtro por categoria em pílulas + grade de cards. */
export function Praticas() {
  const [filtro, setFiltro] = useState<Filtro>("Todos");
  const visiveis = filtro === "Todos" ? praticas : praticas.filter((pratica) => pratica.category === filtro);

  return (
    <section id="praticas" className="bg-blush/70 py-14 sm:py-24 lg:py-28">
      <Container>
        <SectionHeading
          eyebrow={praticasSection.eyebrow}
          title={praticasSection.title}
          description={praticasSection.description}
        />

        <div
          data-reveal
          role="tablist"
          aria-label="Filtrar por habilidade"
          className="no-scrollbar -mx-5 mt-10 flex gap-2.5 overflow-x-auto px-5 sm:mx-0 sm:flex-wrap sm:px-0"
        >
          {categorias.map((categoria) => {
            const ativo = filtro === categoria;
            return (
              <button
                key={categoria}
                type="button"
                role="tab"
                aria-selected={ativo}
                onClick={() => setFiltro(categoria)}
                className={cn(
                  "h-10 shrink-0 cursor-pointer rounded-full px-5 text-[0.84rem] font-medium transition-all duration-300",
                  ativo ? "bg-midnight text-white shadow-soft" : "glass-flat text-ink/80 hover:text-purple",
                )}
              >
                {categoria}
              </button>
            );
          })}
        </div>

        {visiveis.length > 0 ? (
          <Carousel
            key={filtro}
            label={`Práticas: ${filtro}`}
            reveal="none"
            className="mt-8"
            trackClassName={cn(GRID_LG, "lg:grid-cols-3")}
          >
            {visiveis.map((pratica) => (
              <div key={pratica.title} className="glass flex h-full flex-col rounded-card p-7">
                <IconBadge icon={pratica.icon} />
                <h3 className="mt-5 text-[1.15rem] font-medium leading-snug">{pratica.title}</h3>
                <p className="mt-3 flex-1 text-[0.86rem] leading-[1.8] text-muted">{pratica.description}</p>
                <p className="mt-5 text-[0.66rem] font-bold uppercase tracking-[0.22em] text-purple">
                  {pratica.category}
                </p>
              </div>
            ))}
          </Carousel>
        ) : (
          <p className="glass mt-8 rounded-card p-8 text-center text-[0.92rem] text-muted">{praticasSection.empty}</p>
        )}
      </Container>
    </section>
  );
}
