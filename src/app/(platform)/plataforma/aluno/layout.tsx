import type { ReactNode } from "react";
import { routes } from "@/config/routes";
import { PlatformShell } from "@/features/platform/components/shell/platform-shell";
import { initialsOf, requireRole } from "@/server/auth/session";

/** Área do aluno. */
export default async function StudentLayout({ children }: { children: ReactNode }) {
  const session = await requireRole("student");
  return (
    <PlatformShell
      area="student"
      homeHref={routes.platform.student.home}
      showSearch={false}
      user={{ name: session.fullName, role: "Aluno", photo: session.avatarUrl ?? undefined, initials: initialsOf(session.fullName) }}
    >
      {children}
    </PlatformShell>
  );
}

