import type { ReactNode } from "react";
import { routes } from "@/config/routes";
import { PlatformShell } from "@/features/platform/components/shell/platform-shell";
import { initialsOf, requireRole } from "@/server/auth/session";

/** Painel da professora. */
export default async function TeacherLayout({ children }: { children: ReactNode }) {
  const session = await requireRole("teacher");
  return (
    <PlatformShell
      area="teacher"
      homeHref={routes.platform.teacher.home}
      showSearch={false}
      user={{ name: session.fullName, role: session.role === "admin" ? "Administração" : "Professora", photo: session.avatarUrl ?? undefined, initials: initialsOf(session.fullName) }}
    >
      {children}
    </PlatformShell>
  );
}
