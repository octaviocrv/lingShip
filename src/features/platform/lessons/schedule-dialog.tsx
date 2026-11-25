"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { routes } from "@/config/routes";
import type { LessonConfig } from "@/server/repositories/lessons";
import { BtnLink } from "../components/ui";
import { Modal } from "../components/modal";
import { inputClass } from "../components/form-styles";
import { LessonPlanner } from "./teacher-lessons";

type Props = {
  students: { id: string; fullName: string }[];
  selectedId?: string;
  config: LessonConfig | null;
  initialSection: "dates" | "link";
};

/** Agendar aula (professora): modal padrão, aberto pela rota `?agendar=<id>`. */
export function ScheduleDialog({ students, selectedId, config, initialSection }: Props) {
  const router = useRouter();
  const [loading, start] = useTransition();
  return (
    <Modal size="lg" title="Agendar aula" onClose={() => router.replace(routes.platform.teacher.home, { scroll: false })}>
      <div className="space-y-4">
        {students.length ? (
          <label className="block text-sm font-semibold">Aluno
            <select className={inputClass} value={selectedId ?? ""} disabled={loading}
              onChange={(e) => { const href = routes.platform.teacher.schedule(e.target.value); start(() => router.replace(href, { scroll: false })); }}>
              <option value="" disabled>Escolha um aluno</option>
              {students.map((s) => <option key={s.id} value={s.id}>{s.fullName}</option>)}
            </select>
          </label>
        ) : <div className="space-y-3"><p>Cadastre um aluno ativo para marcar a primeira aula.</p><BtnLink href={routes.platform.teacher.students}>Abrir alunos</BtnLink></div>}
        {loading ? <p role="status">Carregando horários…</p> : selectedId && config && <LessonPlanner key={selectedId} studentId={selectedId} config={config} initialSection={initialSection} />}
      </div>
    </Modal>
  );
}
