"use client";

import { useEffect, useRef, useTransition } from "react";
import { useRouter } from "next/navigation";
import { X } from "lucide-react";
import { routes } from "@/config/routes";
import type { LessonConfig } from "@/server/repositories/lessons";
import { Btn, BtnLink } from "../components/ui";
import { inputClass } from "../courses/new-course-form";
import { LessonPlanner } from "./teacher-lessons";

type Props = {
  students: { id: string; fullName: string }[];
  selectedId?: string;
  config: LessonConfig | null;
  initialSection: "dates" | "link";
};

export function ScheduleDialog({ students, selectedId, config, initialSection }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const router = useRouter();
  const [loading, start] = useTransition();
  const close = () => router.replace(routes.platform.teacher.home, { scroll: false });

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    dialog.showModal();
    return () => {
      dialog.close();
      document.body.style.overflow = previous;
    };
  }, []);

  return (
    <dialog ref={ref} aria-labelledby="agenda-titulo" className="fixed inset-0 m-auto w-[calc(100%-1.5rem)] max-w-4xl overflow-hidden rounded-2xl bg-canvas p-0 text-ink shadow-2xl backdrop:bg-midnight/45"
      onCancel={(e) => { e.preventDefault(); close(); }} onClick={(e) => { if (e.target === e.currentTarget) close(); }}>
      <div className="flex max-h-[90dvh] flex-col">
        <header className="flex items-center justify-between gap-4 border-b border-hairline bg-card px-5 py-4">
          <h2 id="agenda-titulo" className="font-serif text-2xl font-semibold text-midnight">Agendar aula</h2>
          <Btn size="sm" variant="secondary" aria-label="Fechar agenda do aluno" onClick={close}><X aria-hidden /></Btn>
        </header>
        <div className="space-y-4 overflow-y-auto overscroll-contain p-4 sm:p-6">
          {students.length ? (
            <label className="block text-sm font-semibold">Aluno
              <select className={inputClass} value={selectedId ?? ""} disabled={loading}
                onChange={(e) => { const href = routes.platform.teacher.schedule(e.target.value); start(() => router.replace(href, { scroll: false })); }}>
                <option value="" disabled>Escolha um aluno</option>
                {students.map(s => <option key={s.id} value={s.id}>{s.fullName}</option>)}
              </select>
            </label>
          ) : <div className="space-y-3"><p>Cadastre um aluno ativo para marcar a primeira aula.</p><BtnLink href={routes.platform.teacher.students}>Abrir alunos</BtnLink></div>}
          {loading ? <p role="status">Carregando horários…</p> : selectedId && config && <LessonPlanner key={selectedId} studentId={selectedId} config={config} initialSection={initialSection} />}
        </div>
      </div>
    </dialog>
  );
}
