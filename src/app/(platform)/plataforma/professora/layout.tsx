import type { ReactNode } from "react";
import { routes } from "@/config/routes";
import { PlatformShell } from "@/features/platform/components/shell/platform-shell";
import { teacher } from "@/features/platform/content/teacher";

/** Painel da professora. */
export default function TeacherLayout({ children }: { children: ReactNode }) {
  return (
    <PlatformShell
      area="teacher"
      homeHref={routes.platform.teacher.home}
      showSearch={false}
      user={{ name: teacher.name, role: teacher.role, photo: teacher.photo }}
    >
      {children}
    </PlatformShell>
  );
}
