"use client";

import { useId, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { Notice } from "@/components/feedback";
import { routes } from "@/config/routes";
import { studentStatusLabel, type StudentSummary } from "@/domain/types";
import type { PlanTier } from "@/config/plan-tiers";
import { initialsOf } from "@/lib/format";
import { cn } from "@/lib/cn";
import { Avatar } from "../components/ui";
import { SheetContext, sheetTabs, type SheetTab } from "./student-sheet";

const focus = "outline-none focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#8b6be8]";

/** Área de trabalho da professora para um aluno. A aba ativa integra a URL sem recarregar dados. */
export function StudentPage({ student, tier, photo, tab = "visao", contentOpen = false, children }: {
  student: StudentSummary;
  tier?: PlanTier | null;
  photo?: string;
  tab?: string;
  contentOpen?: boolean;
  children: ReactNode;
}) {
  const router = useRouter();
  const tabsId = useId();
  const tabsRef = useRef<HTMLElement>(null);
  const fromUrl = (sheetTabs.find(([key]) => key === tab)?.[0] ?? "visao") as SheetTab;
  const [active, setActiveState] = useState<SheetTab>(fromUrl);
  const [seenUrlTab, setSeenUrlTab] = useState(fromUrl);
  if (seenUrlTab !== fromUrl) {
    setSeenUrlTab(fromUrl);
    setActiveState(fromUrl);
  }

  const setActive = (next: SheetTab) => {
    setActiveState(next);
    const url = new URL(window.location.href);
    if (next === "visao") url.searchParams.delete("aba");
    else url.searchParams.set("aba", next);
    url.searchParams.delete("conteudo");
    window.history.replaceState(null, "", url.pathname + url.search);
    requestAnimationFrame(() => tabsRef.current?.scrollIntoView({ block: "start" }));
  };

  const onTabKey = (event: React.KeyboardEvent<HTMLButtonElement>, index: number) => {
    const move = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
    if (!move) return;
    event.preventDefault();
    const target = (index + move + sheetTabs.length) % sheetTabs.length;
    setActive(sheetTabs[target][0]);
    document.getElementById(`${tabsId}-${sheetTabs[target][0]}`)?.focus();
  };

  const stats = [
    { label: "Encontros registrados", value: student.sessions, accent: "border-[#d9c9f1] bg-[#f8f5fd] text-[#5b2d9c]", marker: "bg-[#6d3fc0]" },
    { label: "Produções registradas", value: student.productions, accent: "border-[#f7d4c5] bg-[#fff8f4] text-[#a84120]", marker: "bg-[#eb6834]" },
    { label: "Rascunhos para publicar", value: student.drafts, accent: "border-[#f1c7a6] bg-[#fff6ef] text-[#9a3412]", marker: "bg-[#c2410c]" },
  ];

  return (
    <div className="pb-16 font-sans text-[#241b3a]">
      <Link replace href={routes.platform.teacher.students} onClick={(event) => {
        const saved = sessionStorage.getItem("lingship:teacher:students:return");
        if (!event.ctrlKey && !event.metaKey && !event.shiftKey && saved?.startsWith(`${routes.platform.teacher.students}?`)) {
          event.preventDefault();
          router.replace(saved);
        }
      }} className={cn("mb-5 inline-flex min-h-11 items-center gap-2 text-[0.86rem] font-bold text-[#4c1fb0] hover:underline", focus)}>
        <ArrowLeft aria-hidden className="size-4" /> Voltar para alunos
      </Link>
      <header className="mb-6 flex flex-wrap items-start justify-between gap-x-6 gap-y-4">
        <div className="flex min-w-0 items-center gap-4">
          {photo ? <Avatar src={photo} alt={student.fullName} size="lg" className="ring-0" /> : <span aria-hidden className="grid size-16 shrink-0 place-items-center rounded-full border border-[#d2c4f5] bg-[#e4dcfa] text-[1.5rem] font-bold text-[#4c1fb0]">{initialsOf(student.fullName).slice(0, 1)}</span>}
          <div className="min-w-0">
            <p className="text-[0.7rem] font-bold uppercase tracking-[0.12em] text-[#6e657d]">Ficha do aluno</p>
            <h1 className="break-words text-[clamp(1.7rem,2.5vw,2.25rem)] font-bold leading-tight tracking-[-0.025em]">{student.fullName}</h1>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              {tier && <span className="inline-flex min-h-7 items-center rounded-full bg-[#ede7ff] px-3 text-[0.74rem] font-bold text-[#4c1fb0]">{tier.name} · {tier.weekly}x por semana</span>}
              <span className={cn("inline-flex min-h-7 items-center gap-1.5 rounded-full px-3 text-[0.74rem] font-bold", student.status === "active" ? "bg-[#e4f4ed] text-[#14532d]" : "bg-[#ece8f5] text-[#5a5370]")}>
                <span aria-hidden className={cn("size-1.5 rounded-full", student.status === "active" ? "bg-[#16a34a]" : "bg-[#8f84ab]")} />
                {studentStatusLabel[student.status]}
              </span>
            </div>
          </div>
        </div>
      </header>

      {!contentOpen && (
        <>
          <Notice tone="info" title="Como ler esta ficha" className="mb-6">
            <ul className="list-disc space-y-1 pl-4">
              <li><strong>Situação:</strong> “Ativo” indica que o cadastro do aluno está em andamento.</li>
              <li><strong>Encontros registrados:</strong> aulas que já aconteceram e foram registradas.</li>
              <li><strong>Produções registradas:</strong> textos, falas e outras práticas do aluno.</li>
              <li><strong>Rascunhos para publicar:</strong> encontros e produções ainda invisíveis ao aluno. Esse número faz parte dos dois totais anteriores.</li>
              <li><strong>Histórico de transcrições:</strong> versões anteriores do texto de uma produção, guardadas automaticamente quando ele é alterado. Não contam como novas produções.</li>
              <li><strong>Agenda e horários:</strong> consulte a aba “Aulas” para ver horários e o link da aula.</li>
            </ul>
          </Notice>
          <dl className="mb-6 grid grid-cols-3 gap-3 sm:gap-4">
            {stats.map((stat) => (
              <div key={stat.label} className={cn("rounded-[16px] border px-4 py-4 sm:px-5", stat.label === "Rascunhos para publicar" && stat.value === 0 ? "border-[#e6e1f0] bg-white text-[#241b3a]" : stat.accent)}>
                <dt className="flex items-center gap-2 text-[0.68rem] font-bold uppercase tracking-[0.08em] text-[#6e657d]"><span aria-hidden className={cn("size-2 rounded-full", stat.marker)} />{stat.label}</dt>
                <dd className="mt-1 text-[1.5rem] font-bold leading-none tabular-nums">{stat.value}</dd>
              </div>
            ))}
          </dl>
          <nav ref={tabsRef} role="tablist" aria-label="Ficha do aluno" className="sticky top-0 z-20 mb-6 flex gap-6 overflow-x-auto border-b border-[#e6e1f0] bg-[#f6f4fa]">
            {sheetTabs.map(([key, label], index) => {
              const selected = active === key;
              return <button key={key} id={`${tabsId}-${key}`} type="button" role="tab" aria-selected={selected} aria-controls={`${tabsId}-panel`} tabIndex={selected ? 0 : -1}
                onClick={() => setActive(key)} onKeyDown={(event) => onTabKey(event, index)}
                className={cn("inline-flex min-h-14 shrink-0 cursor-pointer items-center whitespace-nowrap border-b-[3px] text-[0.9rem]", selected ? "border-[#5b2bd0] font-bold text-[#241b3a]" : "border-transparent font-semibold text-[#5a5370] hover:text-[#241b3a]", focus)}>{label}</button>;
            })}
          </nav>
        </>
      )}
      <SheetContext.Provider value={{ active, setActive }}>
        <div id={`${tabsId}-panel`} role={contentOpen ? undefined : "tabpanel"} aria-labelledby={contentOpen ? undefined : `${tabsId}-${active}`}>
          {children}
        </div>
      </SheetContext.Provider>
    </div>
  );
}
