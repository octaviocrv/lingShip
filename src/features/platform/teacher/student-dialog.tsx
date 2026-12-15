"use client";

import { useId, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { routes } from "@/config/routes";
import { ago, dateBR, initialsOf, timeBR, weekdayDayBR } from "@/lib/format";
import { cn } from "@/lib/cn";
import { studentStatusLabel, type StudentSummary } from "@/domain/types";
import type { PlanTier } from "@/config/plan-tiers";
import { Modal } from "../components/modal";
import { Avatar } from "../components/ui";
import { SheetContext, sheetTabs, type SheetTab } from "./student-sheet";

const focus = "outline-none focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#8b6be8]";

/** Ficha do aluno (professora): modal flutuante, aberto pela rota `?aluno=<id>`. */
export function StudentDialog({ student, tier, photo, nextLessonAt = null, tab = "visao", showTabs = true, children }: { student: StudentSummary; tier?: PlanTier | null; photo?: string; nextLessonAt?: string | null; tab?: string; showTabs?: boolean; children: ReactNode }) {
  const router = useRouter();
  const tabsId = useId();
  const close = () => router.replace(routes.platform.teacher.students, { scroll: false });

  const fromUrl = (sheetTabs.find(([key]) => key === tab)?.[0] ?? "visao") as SheetTab;
  const [active, setActive] = useState<SheetTab>(fromUrl);
  // quando a rota muda a aba (ex.: voltar de um material), a ficha acompanha
  const [seenUrlTab, setSeenUrlTab] = useState(fromUrl);
  if (seenUrlTab !== fromUrl) {
    setSeenUrlTab(fromUrl);
    setActive(fromUrl);
  }

  const onTabKey = (event: React.KeyboardEvent<HTMLButtonElement>, index: number) => {
    const move = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
    if (!move) return;
    event.preventDefault();
    const target = (index + move + sheetTabs.length) % sheetTabs.length;
    setActive(sheetTabs[target][0]);
    document.getElementById(`${tabsId}-${sheetTabs[target][0]}`)?.focus();
  };

  const stats = [
    { label: "Encontros", value: String(student.sessions) },
    { label: "Produções", value: String(student.productions) },
    { label: "Último encontro", value: student.lastSessionOn ? dateBR(student.lastSessionOn) : "Sem data", hint: student.lastSessionOn ? ago(student.lastSessionOn) : undefined },
    { label: "Próxima aula", value: nextLessonAt ? weekdayDayBR(nextLessonAt) : "Sem aula marcada", hint: nextLessonAt ? `às ${timeBR(nextLessonAt)}` : undefined },
  ];

  return (
    <Modal
      key={student.id}
      size="xl"
      variant="lume"
      eyebrow="Ficha do aluno"
      title={student.fullName}
      leading={photo ? <Avatar src={photo} alt={student.fullName} size="lg" className="ring-0" /> : <span aria-hidden className="grid size-16 shrink-0 place-items-center rounded-full bg-[#e4dcfa] text-[1.5rem] font-bold text-[#4c1fb0]">{initialsOf(student.fullName).slice(0, 1)}</span>}
      aside={
        <span className="flex flex-wrap items-center justify-end gap-2">
          {tier && <span className="inline-flex h-7 items-center rounded-full bg-[#ede7ff] px-3 text-[0.74rem] font-bold text-[#4c1fb0]">{tier.name} · {tier.weekly}x por semana</span>}
          <span className={cn("inline-flex h-7 items-center gap-1.5 rounded-full px-3 text-[0.74rem] font-bold", student.status === "active" ? "bg-[#e4f4ed] text-[#14532d]" : "bg-[#ece8f5] text-[#5a5370]")}>
            <span aria-hidden className={cn("size-1.5 rounded-full", student.status === "active" ? "bg-[#16a34a]" : "bg-[#8f84ab]")} />
            {studentStatusLabel[student.status]}
          </span>
        </span>
      }
      stats={
        <dl className="grid grid-cols-2 gap-y-4 py-5 sm:grid-cols-4">
          {stats.map((s, i) => (
            <div key={s.label} className={cn("min-w-0 px-5 first:pl-0", i > 0 && "sm:border-l sm:border-white/15")}>
              <dt className="text-[0.68rem] font-bold uppercase tracking-[0.12em] text-[#d9d2ee]">{s.label}</dt>
              <dd className="mt-1 flex flex-wrap items-baseline gap-x-2 text-[1.35rem] font-bold leading-tight text-white">
                {s.value}
                {s.hint && <span className="text-[0.82rem] font-medium text-[#d9d2ee]">{s.hint}</span>}
              </dd>
            </div>
          ))}
        </dl>
      }
      subheader={
        showTabs ? (
          <div role="tablist" aria-label="Ficha do aluno" className="flex shrink-0 gap-6 overflow-x-auto border-b border-[#e6e1f0] bg-white px-7">
            {sheetTabs.map(([key, label], index) => {
              const on = active === key;
              return (
                <button key={key} id={`${tabsId}-${key}`} role="tab" type="button" aria-selected={on} aria-controls={`${tabsId}-panel`} tabIndex={on ? 0 : -1}
                  onClick={() => setActive(key)} onKeyDown={(e) => onTabKey(e, index)}
                  className={cn("relative inline-flex h-14 shrink-0 cursor-pointer items-center whitespace-nowrap border-b-[3px] text-[0.92rem] transition-colors", on ? "border-[#5b2bd0] font-bold text-[#241b3a]" : "border-transparent font-semibold text-[#5a5370] hover:text-[#241b3a]", focus)}>
                  {label}
                </button>
              );
            })}
          </div>
        ) : null
      }
      footer={<button type="button" onClick={close} className={cn("inline-flex h-11 cursor-pointer items-center rounded-full border-[1.5px] border-[#8f84ab] bg-white px-7 text-[0.9rem] font-semibold text-[#241b3a] transition-colors hover:bg-[#f6f4fa]", focus)}>Fechar</button>}
      returnFocusId={`detalhes-${student.id}`}
      onClose={close}
    >
      <SheetContext.Provider value={{ active, setActive, nextLessonAt }}>
        <div id={`${tabsId}-panel`} role={showTabs ? "tabpanel" : undefined} aria-labelledby={showTabs ? `${tabsId}-${active}` : undefined}>
          {children}
        </div>
      </SheetContext.Provider>
    </Modal>
  );
}
