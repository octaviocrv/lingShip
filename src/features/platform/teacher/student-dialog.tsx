"use client";

import type { ReactNode } from "react";
import { useRouter } from "next/navigation";
import { routes } from "@/config/routes";
import { type StudentSummary } from "@/domain/types";
import { Modal } from "../components/modal";
import { Avatar, Pill } from "../components/ui";

/** Ficha do aluno (professora): modal padrão, aberto pela rota `?detalhes=<id>`. */
export function StudentDialog({ student, children }: { student: StudentSummary; children: ReactNode }) {
  const router = useRouter();
  return (
    <Modal
      key={student.id}
      size="xl"
      eyebrow="Ficha do aluno"
      title={student.fullName}
      description={student.email}
      leading={<Avatar initials={student.fullName.split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase()} />}
      aside={student.drafts > 0 ? <Pill tone="warning">{student.drafts} a publicar</Pill> : undefined}
      returnFocusId={`detalhes-${student.id}`}
      onClose={() => router.replace(routes.platform.teacher.students, { scroll: false })}
    >
      {children}
    </Modal>
  );
}
