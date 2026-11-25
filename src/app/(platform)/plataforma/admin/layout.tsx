import type { ReactNode } from "react";
import { routes } from "@/config/routes";
import { PlatformShell } from "@/features/platform/components/shell/platform-shell";
import { initialsOf } from "@/lib/format";
import { requireAdmin } from "@/server/auth/session";

/** Área administrativa (métricas). Exige a equipe: admin ou professora (conferido no servidor, em cada página e, de novo, no banco). */
export default async function AdminLayout({ children }: { children: ReactNode }) {
  const session = await requireAdmin();

  const name = session.role === "admin" ? "Administração" : session.fullName;
  return (
    <PlatformShell
      area="admin"
      homeHref={routes.platform.admin.home}
      searchAction={routes.platform.admin.students}
      searchPlaceholder="Buscar aluno"
      showSearch={false}
      user={{ name, role: session.role === "teacher" ? "Professora · Teacher" : "Administração", initials: initialsOf(name) }}
      panelSwitch={{ label: "Ir para o painel da professora", href: routes.platform.teacher.home }}
    >
      {children}
    </PlatformShell>
  );
}
