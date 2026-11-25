"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { X } from "lucide-react";
import { routes } from "@/config/routes";
import { type StudentSummary } from "@/domain/types";
import { Avatar, Btn, Pill } from "../components/ui";

export function StudentDialog({ student, children }: { student: StudentSummary; children: ReactNode }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const router = useRouter();
  const close = () => router.replace(routes.platform.teacher.students, { scroll: false });

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const trigger = document.getElementById(`detalhes-${student.id}`);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    dialog.showModal();
    return () => {
      dialog.close();
      document.body.style.overflow = overflow;
      trigger?.focus({ preventScroll: true });
    };
  }, [student.id]);

  return (
    <dialog ref={dialogRef} aria-labelledby="ficha-titulo"
      className="fixed inset-0 m-auto w-[calc(100%-1.5rem)] max-w-5xl overflow-hidden rounded-2xl border border-hairline bg-canvas p-0 text-ink shadow-2xl backdrop:bg-midnight/45 backdrop:backdrop-blur-sm"
      onCancel={(event) => { event.preventDefault(); close(); }}
      onClick={(event) => { if (event.target === event.currentTarget) close(); }}>
      <div className="flex max-h-[90dvh] flex-col">
        <header className="flex shrink-0 items-center gap-3 border-b border-hairline bg-card px-4 py-4 sm:px-7">
          <Avatar initials={student.fullName.split(/\s+/).slice(0, 2).map(part => part[0]).join("").toUpperCase()} />
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold text-purple">Ficha do aluno</p>
            <h2 id="ficha-titulo" className="break-words font-serif text-2xl font-semibold text-midnight">{student.fullName}</h2>
            {student.email && <p className="break-all text-xs text-muted">{student.email}</p>}
          </div>
          {student.drafts > 0 && <Pill tone="warning">{student.drafts} a publicar</Pill>}
          <Btn size="sm" variant="secondary" aria-label="Fechar ficha" onClick={close}><X aria-hidden /></Btn>
        </header>
        <div className="min-h-0 overflow-y-auto overscroll-contain p-3 sm:p-6">{children}</div>
      </div>
    </dialog>
  );
}
