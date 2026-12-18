"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Um benefício real da plataforma, no lugar das antigas métricas: mesma estrutura do MetricItem
 * (destaque em Lora grafite, fio laranja que cresce no hover, rótulo em Montserrat caixa alta roxa)
 * e a mesma entrada em cascata, só que sem número. Sem JS ou com "reduzir movimento" aparece pronto.
 */
export function BenefitItem({ title, label, delay = 0 }: { title: string; label: string; delay?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const [armed, setArmed] = useState(false);
  const [go, setGo] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    setArmed(true);
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        io.disconnect();
        setGo(true);
      },
      { threshold: 0.6 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const hidden = armed && !go;

  return (
    <div ref={ref} className="group flex flex-col-reverse items-center px-4 text-center">
      <dt
        className="mt-4 text-[0.7rem] font-bold uppercase tracking-[0.2em] text-purple"
        style={{
          opacity: hidden ? 0 : 1,
          transform: hidden ? "translateY(10px)" : "none",
          transition: go ? `opacity .9s ease ${delay + 350}ms, transform .9s cubic-bezier(.22,1,.36,1) ${delay + 350}ms` : "none",
        }}
      >
        {label}
      </dt>

      <span
        aria-hidden
        className="mt-3 block h-[3px] w-10 rounded-full bg-orange transition-[width] duration-500 ease-out group-hover:w-16"
        style={{
          transform: hidden ? "scaleX(0)" : "scaleX(1)",
          transition: go ? `transform .8s cubic-bezier(.22,1,.36,1) ${delay + 200}ms, width .5s ease-out` : undefined,
        }}
      />

      <dd
        className="m-0 flex items-baseline justify-center font-serif text-[clamp(1.7rem,1.2rem+1.4vw,2.5rem)] font-semibold leading-none text-midnight transition-transform duration-500 ease-out group-hover:-translate-y-1 max-lg:font-medium max-lg:tracking-[-0.015em]"
        style={{
          opacity: hidden ? 0 : 1,
          transform: hidden ? "translateY(14px)" : undefined,
          transition: go ? `opacity .8s ease ${delay}ms, transform .8s cubic-bezier(.22,1,.36,1) ${delay}ms` : undefined,
        }}
      >
        {title}
      </dd>
    </div>
  );
}
