import type { ReactNode } from "react";
import { backendMode } from "@/config/env";
import { routes } from "@/config/routes";
import { PlatformShell } from "@/features/platform/components/shell/platform-shell";
import { teacher } from "@/features/platform/content/teacher";
import { requireRole } from "@/server/auth/session";

/** Painel da professora. Entra a equipe: professora ou admin (conferido no servidor). */
export default async function TeacherLayout({ children }: { children: ReactNode }) {
  const session = await requireRole("teacher");
  return (
    <PlatformShell
      area="teacher"
      homeHref={routes.platform.teacher.home}
      searchAction={routes.platform.teacher.contents}
      searchPlaceholder="Buscar no acervo por pergunta"
      // o painel de métricas só existe com o banco real (no modo demonstração não há admin)
      panelSwitch={backendMode === "supabase" ? { label: "Ir para o painel de métricas", href: routes.platform.admin.home } : undefined}
      user={{ name: session.fullName, role: session.role === "admin" ? "Administração" : teacher.role, photo: session.demo ? teacher.photo : undefined, initials: session.fullName.split(" ").map((w) => w[0]).slice(0, 2).join("") }}
    >
      {children}
    </PlatformShell>
  );
}
