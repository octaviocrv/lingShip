import type { ReactNode } from "react";
import { routes } from "@/config/routes";
import { PlatformShell } from "@/features/platform/components/shell/platform-shell";
import { initialsOf, requireAdmin } from "@/server/auth/session";

/** Área administrativa. Exige o papel admin (conferido no servidor, em cada página e, de novo, no banco). */
export default async function AdminLayout({ children }: { children: ReactNode }) {
  const session = await requireAdmin();

  return (
    <PlatformShell
      area="admin"
      homeHref={routes.platform.admin.home}
      searchAction={routes.platform.admin.students}
      searchPlaceholder="Buscar aluno"
      showSearch={false}
      user={{ name: session.fullName, role: "Administração", initials: initialsOf(session.fullName) }}
    >
      {children}
    </PlatformShell>
  );
}
