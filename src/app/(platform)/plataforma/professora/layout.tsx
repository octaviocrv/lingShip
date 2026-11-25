import type { ReactNode } from "react";
import { routes } from "@/config/routes";
import { PlatformShell } from "@/features/platform/components/shell/platform-shell";
import { teacher } from "@/features/platform/content/teacher";
import { requireRole } from "@/server/auth/session";

/** Painel da professora. Só entra quem tem o papel "teacher" (conferido no servidor). */
export default async function TeacherLayout({ children }: { children: ReactNode }) {
  const session = await requireRole("teacher");
  return (
    <PlatformShell
      area="teacher"
      homeHref={routes.platform.teacher.home}
      searchAction={routes.platform.teacher.contents}
      searchPlaceholder="Buscar no acervo por pergunta"
      user={{ name: session.fullName, role: teacher.role, photo: session.demo ? teacher.photo : undefined, initials: session.fullName.split(" ").map((w) => w[0]).slice(0, 2).join("") }}
    >
      {children}
    </PlatformShell>
  );
}
