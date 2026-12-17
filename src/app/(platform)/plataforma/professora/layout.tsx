import type { ReactNode } from "react";
import { backendMode } from "@/config/env";
import { routes } from "@/config/routes";
import { ToastProvider } from "@/components/feedback/toast";
import { PlatformShell } from "@/features/platform/components/shell/platform-shell";
import { teacher } from "@/features/platform/content/teacher";
import { initialsOf } from "@/lib/format";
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
      showSearch={false}
      // o painel de métricas só existe com o banco real (no modo demonstração não há admin)
      panelSwitch={backendMode === "supabase" ? { label: "Ir para a Administração", href: routes.platform.admin.home } : undefined}
      user={{ name: session.fullName, role: session.role === "admin" ? "Administração" : "Professora · Teacher", photo: session.demo ? teacher.photo : (session.avatarUrl ?? undefined), initials: initialsOf(session.fullName) }}
    >
      <ToastProvider>{children}</ToastProvider>
    </PlatformShell>
  );
}
