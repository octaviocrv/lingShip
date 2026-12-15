"use client";

import type { ReactNode } from "react";
import { useRouter } from "next/navigation";
import { routes } from "@/config/routes";
import { type StudentSummary } from "@/domain/types";
import { Modal } from "../components/modal";
import type { PlanTier } from "@/config/plan-tiers";
import { Avatar, Pill } from "../components/ui";
import { TierPill } from "../components/tier-pill";

/** Ficha do aluno (professora): modal padrão, aberto pela rota `?detalhes=<id>`. */
export function StudentDialog({ student, tier, photo, children }: { student: StudentSummary; tier?: PlanTier | null; photo?: string; children: ReactNode }) {
  const router = useRouter();
  const close = () => router.replace(routes.platform.teacher.students, { scroll: false });
  return (
    <Modal
      key={student.id}
      size="xl"
      variant="lume"
      title={student.fullName}
      description={student.email ? `Ficha do aluno · ${student.email}` : "Ficha do aluno"}
      leading={<Avatar src={photo} alt={photo ? student.fullName : undefined} initials={student.fullName.split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase()} />}
      aside={
        tier || student.drafts > 0 ? (
          <span className="flex flex-wrap items-center gap-1.5">
            <TierPill tier={tier} withFrequency />
            {student.drafts > 0 && <Pill tone="warning">{student.drafts} a publicar</Pill>}
          </span>
        ) : undefined
      }
      footer={<button type="button" onClick={close} className="inline-flex h-11 cursor-pointer items-center rounded-full border-[1.5px] border-[#8f84ab] bg-white px-6 text-[0.86rem] font-semibold text-[#241b3a] outline-none transition-colors hover:bg-[#f6f4fa] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#8b6be8]">Fechar</button>}
      returnFocusId={`detalhes-${student.id}`}
      onClose={close}
    >
      {children}
    </Modal>
  );
}
