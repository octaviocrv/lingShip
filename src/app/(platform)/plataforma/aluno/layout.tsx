import type { ReactNode } from "react";
import { routes } from "@/config/routes";
import { PlatformShell } from "@/features/platform/components/shell/platform-shell";
import { initialsOf } from "@/lib/format";
import { requireRole } from "@/server/auth/session";

/** Área do aluno. Só entra quem tem o papel "student" (conferido no servidor). */
export default async function StudentLayout({ children }: { children: ReactNode }) {
  const session = await requireRole("student");

  return (
    <PlatformShell
      area="student"
      homeHref={routes.platform.student.home}
      searchAction={routes.platform.student.conversations}
      searchPlaceholder="Busque com suas palavras: “como sair do good”"
      showSearch={false}
      user={{ name: session.fullName, role: "Aluno · Student", photo: session.avatarUrl ?? undefined, initials: initialsOf(session.fullName) }}
    >
      {children}
    </PlatformShell>
  );
}
